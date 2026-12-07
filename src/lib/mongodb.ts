import { MongoClient } from "mongodb";
import {
  getMongoConnection,
  type MongoConnectionCache,
} from "./mongo-connection";

if (!process.env.MONGODB_URI) {
  throw new Error('Invalid/Missing environment variable: "MONGODB_URI"');
}

const uri = process.env.MONGODB_URI;
const localCache: MongoConnectionCache = {};

// Each supported feature owns its indexes; connecting does not initialize retired features.
const initialize = async () => {};

function getClientPromise(): Promise<MongoClient> {
  if (process.env.NODE_ENV === "development") {
    const globalWithMongo = global as typeof globalThis & {
      _mongoConnectionCache?: MongoConnectionCache;
    };
    const cache = (globalWithMongo._mongoConnectionCache ??= {});
    return getMongoConnection(cache, uri, initialize);
  }
  return getMongoConnection(localCache, uri, initialize);
}

const lazyClientPromise = {
  then<TResult1 = MongoClient, TResult2 = never>(
    onfulfilled?:
      | ((value: MongoClient) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) {
    return getClientPromise().then(onfulfilled, onrejected);
  },
} as Promise<MongoClient>;

export default lazyClientPromise;
