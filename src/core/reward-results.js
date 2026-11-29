import {LEVELS,campaignProgress} from "../levels/campaign.js";
import {REWARDS,nextReward} from "./cosmetic-catalog.js";

// Derive the result from the two official totals, not the attempt's stars.
// No second save, claimed flag or reward currency is needed.
export function rewardProgress(before,after){
 const earned=Math.max(0,after-before);
 return {before,after,earned,newlyUnlocked:REWARDS.filter(item=>before<item.stars&&item.stars<=after),next:nextReward(after),unlocked:REWARDS.filter(item=>item.stars<=after).length};
}
export function recordCampaignCompletion(best,result){
 if(!LEVELS.some(level=>level.id===result?.levelId))return null;
 const before=campaignProgress(best).stars;
 const update=best.record(result);
 if(!update)return null;
 const progress=campaignProgress(best);
 return {best:update,progress,rewards:rewardProgress(before,progress.stars)};
}
