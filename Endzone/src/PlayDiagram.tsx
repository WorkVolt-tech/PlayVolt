import React,{useId} from 'react';
import type {Play} from '../shared/matchRoom';
type Guide={en:string;fr:string;paths:string[];pass?:number[];direct?:boolean;defense?:boolean};
export const guides:Record<Play,Guide>={
 'inside-run':{en:'QB hands off to RB through the interior line. Good for short gains.',fr:'Le quart remet au demi, qui traverse la ligne intérieure.',paths:['M65 88 L65 108','M65 108 L77 70 L77 23']},
 'short-pass':{en:'QB throws to a receiver on a short route. Look for open coverage.',fr:'Le quart lance une passe courte à un receveur démarqué.',paths:['M22 62 L22 30 L46 30','M65 88 L46 30'],pass:[1]},
 'play-action':{en:'Fake a run, then throw to an open receiver.',fr:'Feinte de course, puis passe à un receveur démarqué.',paths:['M65 88 L65 108 L73 69','M108 62 L108 18 L88 18','M65 88 L88 18'],pass:[2]},
 rpo:{en:'Read the defense and choose a run or a pass.',fr:'Lire la défense et choisir une course ou une passe.',paths:['M65 88 L65 108 L77 25','M22 62 L22 30 L46 30','M65 88 L46 30'],pass:[2]},
 'read-option':{en:'QB reads a defender, then keeps the ball or hands off to RB.',fr:'Le quart lit un défenseur et garde le ballon ou le remet au demi.',paths:['M65 88 L65 108 L78 25','M65 88 L36 73 L36 20']},
 'counter-run':{en:'RB steps one way, then cuts back against the defense.',fr:'Le demi feinte un côté puis coupe dans la direction opposée.',paths:['M65 88 L65 108','M65 108 L89 89 L42 69 L42 20']},
 reverse:{en:'Two handoffs reverse the direction of the run.',fr:'Deux remises inversent la direction de la course.',paths:['M65 88 L65 108 L95 87','M108 62 L95 87 L24 77 L24 20']},
 'end-around':{en:'A wide receiver loops behind the QB for a handoff and runs outside.',fr:'Un receveur contourne le quart, reçoit une remise et court à l’extérieur.',paths:['M108 62 L65 88 L20 75 L20 18']},
 'jet-sweep':{en:'A receiver crosses the backfield quickly, takes a handoff and attacks the edge.',fr:'Un receveur traverse rapidement le champ arrière, reçoit une remise et attaque le bord.',paths:['M108 62 L86 88 L65 88 L20 78 L20 18']},
 'flea-flicker':{en:'RB takes a handoff, tosses backward to QB, then QB throws downfield.',fr:'Le demi reçoit une remise, retourne le ballon au quart, qui lance vers l’avant.',paths:['M65 88 L65 108 L77 75','M77 75 L65 88','M22 62 L22 18','M65 88 L22 18'],pass:[1,3]},
 'halfback-pass':{en:'QB hands off to RB, who throws a forward pass instead of running.',fr:'Le quart remet au demi, qui lance une passe au lieu de courir.',paths:['M65 88 L65 108 L82 87','M22 62 L22 22','M82 87 L22 22'],pass:[2]},
 'double-pass':{en:'QB throws backward to a receiver, who may throw one forward pass.',fr:'Le quart lance vers l’arrière au receveur, qui peut lancer une passe vers l’avant.',paths:['M108 62 L108 101','M65 88 L108 101','M22 62 L22 20','M108 101 L22 20'],pass:[1,3]},
 'hook-lateral':{en:'A receiver catches a short pass and laterals backward to a trailing teammate.',fr:'Un receveur capte une passe courte puis transmet vers l’arrière à un coéquipier.',paths:['M22 62 L22 30 L44 30','M65 88 L44 30','M50 62 L50 41','M44 30 L50 41','M50 41 L77 16'],pass:[1,3]},
 wildcat:{en:'RB receives the snap directly; QB splits wide. RB runs behind blockers.',fr:'Le demi reçoit directement la mise en jeu; le quart se place à l’extérieur.',paths:['M65 62 L65 88','M65 88 L82 67 L82 20'],direct:true},
 'statue-of-liberty':{en:'QB fakes a pass, then hands off behind the back to a receiver.',fr:'Le quart feint une passe puis remet le ballon derrière son dos.',paths:['M108 62 L65 92 L28 77 L28 20']},
 'fake-punt':{en:'Line up to punt, but run or pass instead of kicking.',fr:'Formation de dégagement, mais course ou passe au lieu du botté.',paths:['M65 105 L85 72 L85 23','M65 105 L22 25'],pass:[1]},
 'fake-field-goal':{en:'Pretend to attempt a field goal; the holder may run or pass.',fr:'Feinte de placement; le teneur peut courir ou lancer.',paths:['M65 90 L85 70 L85 22','M65 90 L22 30'],pass:[1]},
 punt:{en:'Kick deep to surrender possession and improve field position.',fr:'Dégagement profond pour céder le ballon et améliorer la position.',paths:['M65 108 L65 12'],pass:[0]},
 'field-goal':{en:'Kick between the uprights for three points.',fr:'Botté entre les poteaux pour trois points.',paths:['M65 95 L65 12'],pass:[0]},
 kickoff:{en:'Kick deep to the receiving team to start a drive.',fr:'Coup d’envoi profond vers l’équipe adverse.',paths:['M65 88 L90 12'],pass:[0]},
 'onside-kick':{en:'Short kick to try to recover possession after ten yards or receiving-team contact.',fr:'Botté court pour tenter une récupération après dix verges ou un contact adverse.',paths:['M65 88 L90 64'],pass:[0]},
 'extra-point':{en:'Kick through the uprights for one point after a touchdown.',fr:'Botté entre les poteaux pour un point après un touché.',paths:['M65 88 L65 12'],pass:[0]},
 'two-point':{en:'Run from short range to try for two points.',fr:'Course à courte distance pour tenter deux points.',paths:['M65 88 L65 108 L78 23']},
 zone:{en:'Defenders cover areas and react to routes entering their zone.',fr:'Les défenseurs couvrent des zones et réagissent aux trajectoires.',paths:['M24 47 L24 23','M65 47 L65 23','M106 47 L106 23'],defense:true},
 man:{en:'Defenders follow assigned receivers.',fr:'Les défenseurs suivent les receveurs assignés.',paths:['M24 47 L18 68','M65 47 L65 72','M106 47 L112 68'],defense:true},
 blitz:{en:'Extra defenders rush the quarterback, leaving less coverage.',fr:'Des défenseurs supplémentaires foncent sur le quart, réduisant la couverture.',paths:['M24 47 L60 88','M47 47 L60 88','M83 47 L70 88','M106 47 L70 88'],defense:true},
 'run-contain':{en:'Edge defenders stay wide to contain outside runs.',fr:'Les défenseurs extérieurs contiennent les courses sur les côtés.',paths:['M24 47 L12 65','M65 47 L65 69','M106 47 L118 65'],defense:true},
 'deep-coverage':{en:'More defenders stay deep to prevent long passes.',fr:'Plus de défenseurs restent en profondeur pour contrer les longues passes.',paths:['M24 47 L15 10','M65 47 L65 9','M106 47 L115 10'],defense:true}
};
export function PlayDiagram({play,lang}:{play:Play;lang:'en'|'fr'}){
 const id=useId().replace(/:/g,'');const g=guides[play];if(!g)return null;
 const offense=[22,108,43,54,65,76,87,34,96].map(x=>[x,62]);
 // Step 98: the description wraps under the drawing when there is no room beside it (a 360 px phone in portrait).
 return <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8,minWidth:0}}>
  <svg viewBox="0 0 130 120" role="img" aria-label={g[lang]} style={{width:112,height:102,flexShrink:0,background:'#164b37',borderRadius:6}}>
   <defs><marker id={id+'arrow'} markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="#f8d76c"/></marker></defs>
   {[18,40,62,84,106].map(y=><path key={y} d={'M4 '+y+'H126'} stroke="#d6e9da" strokeOpacity=".4" strokeDasharray={y===62?'3 2':undefined}/>)}
   {offense.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3.4" fill="#70d8ff" stroke="#12344a"/>)}
   {[[65,88,g.direct?'RB':'QB'],[g.direct?114:65,g.direct?66:108,g.direct?'QB':'RB']].map(([x,y,role])=><g key={role}><circle cx={x} cy={y} r="6" fill="#70d8ff"/><text x={x} y={Number(y)+2} fontSize="5.5" textAnchor="middle" fill="#102b3b" fontWeight="bold">{role}</text></g>)}
   {[24,47,65,83,106].map(x=><path key={x} d={'M'+(x-3)+' 44l6 6m-6 0l6 -6'} stroke="#ff929b" strokeWidth="1.8"/>)}
   {g.paths.map((d,i)=><path key={i} d={d} fill="none" stroke="#f8d76c" strokeWidth="2" strokeDasharray={g.pass?.includes(i)?'4 3':undefined} strokeLinecap="round" strokeLinejoin="round" markerEnd={'url(#'+id+'arrow)'}/>)}
  </svg>
  <div style={{fontSize:12,lineHeight:1.3,minWidth:0,flex:'1 1 110px'}}>{g[lang]}<small style={{display:'block',opacity:.8,marginTop:4}}>{lang==='en'?'Concept diagram · dashed = ball flight':'Schéma de principe · pointillés = ballon en vol'}</small></div>
 </div>;
}
