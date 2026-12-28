/** Step 112 "Ask to part ways": display rules for the coach's and the athlete's side of a request. */
export type PartWaysStatus='open'|'countered'|'accepted'|'declined'|'withdrawn'|'expired';
export type PartWaysRequest={requestId:string;contractId:string;side:'coach'|'athlete';athlete:string;team:string;offerCents:number;counterCents:number|null;agreedCents:number|null;note:string|null;status:PartWaysStatus;fullCents:number;createdAt:string;expiresAt:string};
type Lang='en'|'fr';

/** The open request for this contract (if any) and the latest finished one, newest first in the list. */
export function partWaysFor(list:PartWaysRequest[],contractId:string){
 const mine=list.filter(r=>r.contractId===contractId);
 return {open:mine.find(r=>r.status==='open'||r.status==='countered')??null,last:mine.find(r=>r.status!=='open'&&r.status!=='countered')??null};
}

/** Whole dollars typed by the user → cents, or null when not a whole number. */
export function dollarsToCents(v:string):number|null{
 const t=v.trim();if(!/^\d{1,12}$/.test(t))return null;return Number(t)*100;
}

/** Why an amount can't be sent, or null. Coach: 0..full. Athlete counter: above the offer, at most full. */
export function amountProblem(cents:number|null,full:number,offer:number|null,lang:Lang):string|null{
 const fr=lang==='fr';
 if(cents===null)return fr?'Entrez un montant en dollars entiers.':'Enter a whole-dollar amount.';
 if(cents>full)return fr?'Au plus le salaire garanti restant.':'At most the remaining guaranteed salary.';
 if(offer!==null&&cents<=offer)return fr?'Plus que l’offre de l’entraîneur.':'More than the coach’s offer.';
 return null;
}

/** Which buttons a side gets on an open request. */
export function partWaysActions(r:PartWaysRequest):Array<'accept'|'decline'|'counter'|'withdraw'>{
 if(r.status==='open')return r.side==='athlete'?['accept','counter','decline']:['withdraw'];
 if(r.status==='countered')return r.side==='coach'?['accept','withdraw']:[];
 return [];
}

/** The one line describing where a request stands, for the side looking at it. */
export function partWaysLine(r:PartWaysRequest,lang:Lang,money:(c:number)=>string):string{
 const fr=lang==='fr';
 switch(r.status){
  case 'open':return r.side==='coach'?(fr?'Offre envoyée à ':'Offer sent to ')+r.athlete+(fr?' : ':': ')+money(r.offerCents)+(fr?' — en attente de sa réponse.':' — waiting for his answer.')
   :r.team+(fr?' propose de se séparer : ':' asks to part ways: ')+money(r.offerCents)+(fr?' sur ':' of ')+money(r.fullCents)+(fr?' restants.':' remaining.');
  case 'countered':return r.side==='coach'?r.athlete+(fr?' demande ':' asks for ')+money(r.counterCents??0)+(fr?' (votre offre : ':' (your offer: ')+money(r.offerCents)+').'
   :(fr?'Votre contre-offre de ':'Your counter of ')+money(r.counterCents??0)+(fr?' attend la réponse de l’entraîneur.':' is waiting for the coach.');
  case 'accepted':return (fr?'Séparation acceptée : ':'Parted ways: ')+money(r.agreedCents??0)+(fr?' versés.':' paid.');
  case 'declined':return r.side==='coach'?r.athlete+(fr?' a refusé de se séparer.':' declined to part ways.'):(fr?'Vous avez refusé la demande.':'You declined the request.');
  case 'withdrawn':return r.side==='coach'?(fr?'Demande retirée.':'Request withdrawn.'):r.team+(fr?' a retiré sa demande.':' withdrew its request.');
  case 'expired':return fr?'Demande expirée sans réponse.':'Request expired without an answer.';
 }
}

const REASONS:Record<string,[string,string]>={
 ROSTER_LOCKED:['Not possible during a match.','Impossible pendant un match.'],
 INSUFFICIENT_RESERVED_CASH:['The team doesn’t have the cash to restore the computer player.','L’équipe n’a pas les liquidités pour rétablir le joueur IA.'],
 RESTORE_SALARY_CAP:['The computer player taking the spot would exceed the cap.','Le joueur IA qui reprend la place dépasserait le plafond.'],
 RELEASE_NOT_AVAILABLE:['Possible after the signing bonus is paid and before the contract ends.','Possible après la prime de signature, avant la fin du contrat.'],
 REQUEST_OPEN:['A request is already open for this player.','Une demande est déjà ouverte pour ce joueur.'],
 REQUEST_CLOSED:['This request is no longer open.','Cette demande n’est plus ouverte.'],
 WAITING_FOR_COACH:['Waiting for the coach.','En attente de l’entraîneur.'],
 WAITING_FOR_ATHLETE:['Waiting for the player.','En attente du joueur.'],
 INVALID_AMOUNT:['That amount isn’t allowed.','Ce montant n’est pas permis.'],
 CONTRACT_CLOSED:['Contract already closed.','Contrat déjà terminé.'],
};
export function partWaysReason(code:string,lang:Lang):string{
 const r=REASONS[code];return r?r[lang==='fr'?1:0]:(lang==='fr'?'Action non confirmée; réessayez.':'Not confirmed; try again.');
}
