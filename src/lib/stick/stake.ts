export function stickStake(won:boolean,stake:number,realMoney:boolean){
 const amount=realMoney?'$'+stake:stake+' play chip';
 return 'You '+(won?'won':'lost')+' the '+amount+' stake';
}
