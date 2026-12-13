// Canonical vertical view anchor. Rendering may smooth toward this position;
// authoritative world effects use the unsmoothed anchor, not a client's camera.
export function verticalViewAnchor(y,height,viewHeight=390){
 return Math.max(0,Math.min(height-viewHeight,y-viewHeight*.58));
}
