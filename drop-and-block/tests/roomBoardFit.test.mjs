import test from 'node:test';
import assert from 'node:assert/strict';
import {boardWidthForViewport} from '../src/roomBoardFit.js';

test('boards stay within the remaining mobile width and height across all player counts',()=>{
 for(const [columns,rows] of [[7,6],[9,8],[12,9],[14,10]]){
  for(const [availableWidth,availableHeight] of [[280,240],[340,360],[390,440],[680,230],[1100,640]]){
   const w=boardWidthForViewport({availableWidth,availableHeight,columns,rows,chrome:52});
   assert.ok(w<=availableWidth&&w<=720);
   assert.ok(w*rows/columns+52<=availableHeight);
  }
 }
});
test('short viewports never produce negative board dimensions',()=>{
 assert.equal(boardWidthForViewport({availableWidth:300,availableHeight:30,columns:14,rows:10,chrome:52}),0);
});
