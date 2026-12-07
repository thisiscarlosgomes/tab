import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { DinnerService } from "../../src/lib/dinner/service";
import { MongoRoomStore } from "../../src/lib/dinner/mongo-store";
import { DinnerAgentService } from "../../src/lib/dinner/agent/service";

test("live history beyond 25 messages retrieves owner-authorized room and personal evidence", {skip: !process.env.OPENAI_API_KEY}, async () => {
  const mongo = await MongoMemoryServer.create();
  const client = await MongoClient.connect(mongo.getUri());
  try {
    const db = client.db("history-window-live");
    const dinner = new DinnerService(new MongoRoomStore(db));
    const actor = {id:randomUUID(),name:"Alex",twitterSubject:null};
    const room = await dinner.create(actor,{clientId:randomUUID(),name:"History test",purpose:"Disposable context-window test"});
    await dinner.setAssistance(room.id,actor,"mentions");
    const agent = new DinnerAgentService(db,dinner);
    const label = `Orchid-${randomUUID().slice(0,8)}`;
    await dinner.send(room.id,actor,{clientId:randomUUID(),text:`The archive label is ${label}.`});
    await agent.personalSend(actor,{clientId:randomUUID(),text:`The archive label is ${label}.`});
    for(let i=0;i<26;i++) {
      await dinner.send(room.id,actor,{clientId:randomUUID(),text:`Unrelated check-in ${i+1}: just passing through.`});
      await agent.personalSend(actor,{clientId:randomUUID(),text:`Unrelated check-in ${i+1}: just passing through.`});
    }
    const roomQuestion = await dinner.send(room.id,actor,{clientId:randomUUID(),text:"@Tab what was the exact archive label mentioned earlier? Search older room messages if needed."});
    const roomReply = await agent.respond(actor,{kind:"room",roomId:room.id},roomQuestion.id);
    console.log(JSON.stringify({surface:"room",reply:roomReply.text}));
    assert.ok(roomReply.text.includes(label),"Room must retrieve the exact older label");
    const personalQuestion = await agent.personalSend(actor,{clientId:randomUUID(),text:"What was the exact archive label I mentioned earlier in this private chat? If it is unavailable, say so rather than guess."});
    const personalReply = await agent.respond(actor,{kind:"personal"},personalQuestion.id);
    console.log(JSON.stringify({surface:"personal",reply:personalReply.text}));
    assert.ok(personalReply.text.includes(label),"Private agent must retrieve the exact older label");
    assert.equal((await dinner.memberRoom(room.id,actor)).expenses.length,0);
    assert.equal(await db.collection("dinner-agent-proposals").countDocuments(),0);
    assert.equal(await db.collection("dinner-agent-plan-proposals").countDocuments(),0);
  } finally { await client.close(); await mongo.stop(); }
});

test("live historical recall distinguishes a corrected fact from its original value", {skip: !process.env.OPENAI_API_KEY}, async () => {
  const mongo = await MongoMemoryServer.create();
  const client = await MongoClient.connect(mongo.getUri());
  try {
    const db=client.db('history-corrections-live');
    const dinner=new DinnerService(new MongoRoomStore(db));
    const actor={id:randomUUID(),name:'Alex',twitterSubject:null};
    const room=await dinner.create(actor,{clientId:randomUUID(),name:'Corrections test',purpose:'Disposable read-only recall'});
    await dinner.setAssistance(room.id,actor,'mentions');
    const agent=new DinnerAgentService(db,dinner);
    const original=`Cedar-${randomUUID().slice(0,8)}`;
    const current=`Maple-${randomUUID().slice(0,8)}`;
    const statements=[`The archive label is ${original}.`, `Correction: the archive label is now ${current}. This replaces ${original}; use the new label going forward.`, ...Array.from({length:26},(_,i)=>`Unrelated check-in ${i+1}: no changes.`)];
    for(const text of statements) {
      await dinner.send(room.id,actor,{clientId:randomUUID(),text});
      await agent.personalSend(actor,{clientId:randomUUID(),text});
    }
    for(const scope of [{kind:'room' as const,roomId:room.id},{kind:'personal' as const}]) {
      for(const [question,expected,excluded] of [
        ['What is the current archive label? Reply with only that label.',current,original],
        ['What was the original archive label before my correction? Reply with only that old label.',original,current],
      ]) {
        const source=scope.kind==='room'
          ? await dinner.send(room.id,actor,{clientId:randomUUID(),text:`@Tab ${question}`})
          : await agent.personalSend(actor,{clientId:randomUUID(),text:question});
        const reply=await agent.respond(actor,scope,source.id);
        console.log(JSON.stringify({surface:scope.kind,question,reply:reply.text,tools:await db.collection("dinner-agent-runs").find({}, {projection:{_id:0,tools:1,action:1,status:1}}).toArray()}));
        assert.ok(reply.text.includes(expected),`Expected ${expected}`);
        assert.ok(!reply.text.includes(excluded),'Must distinguish current and original values');
      }
    }
    assert.equal((await dinner.memberRoom(room.id,actor)).expenses.length,0);
    assert.equal(await db.collection('dinner-agent-proposals').countDocuments(),0);
    assert.equal(await db.collection('dinner-agent-plan-proposals').countDocuments(),0);
  } finally {await client.close();await mongo.stop();}
});
