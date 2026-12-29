// A ground slide, read only from pose fields every viewer already receives (no new network field):
// stepDash keeps squash at .3 or more and the body crouched while a slide runs; a plain dash does neither together.
export const slidingPose=p=>!!p.dashing&&!!p.onGround&&(p.squash||0)>=.28&&(p.crouchAmt||0)>.05&&!p.plunging&&!p.hang&&!p.cling&&!p.climb&&!(p.castT>0);
