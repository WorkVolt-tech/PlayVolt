// Compose durable account and session services for an authenticated online room owner.
// Caller must verify accounts and allocate a stable account store, never accept client builds.
import {createStorySessionStorage} from './storySessionStorage.js';
import {createStoryRewardService} from './storyRewards.js';
import {createStoryChestService} from './storyChests.js';
import {createStoryQuestProgress} from './storyQuestProgress.js';
import {createStoryBarrierProgress} from './storyBarrierProgress.js';
import {createSqliteStorySessionStore} from './storySessionSqlite.js';
import {createStoryOnlineSession} from './storyOnlineSession.js';
export function createStoryOnlineFactory({storage,accountStore,clock=Date.now}={}){
 if(typeof accountStore?.transact!=='function')throw Error('trusted account service required');
 const sessions=createStorySessionStorage({store:createSqliteStorySessionStore(storage,{clock}),clock,rewards:createStoryRewardService({store:accountStore,clock}),chests:createStoryChestService({store:accountStore}),barriers:createStoryBarrierProgress({store:accountStore}),quests:createStoryQuestProgress({store:accountStore})});
 return {async create(args,hooks={}){return createStoryOnlineSession({...hooks,session:await sessions.create(args),clock});},async resume(args,hooks={}){return createStoryOnlineSession({...hooks,session:await sessions.resume(args),clock});}};
}
