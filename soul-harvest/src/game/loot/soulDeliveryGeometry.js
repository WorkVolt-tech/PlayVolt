export const SLASH_PROFILE={
 sword:{range:110,ms:330,launch:22,height:1.25,width:.36},
 greatsword:{range:215,ms:450,launch:30,height:1.42,width:.46}
};
export function slashGeometry(type,blade){const p=SLASH_PROFILE[type];return {...p,h:blade*p.height/2,w:blade*p.width};}
