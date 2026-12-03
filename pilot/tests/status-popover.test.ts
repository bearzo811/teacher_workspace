import test from 'node:test';
import assert from 'node:assert/strict';
import {statusPopoverPosition} from '../lib/status-popover';
test('status popup stays near its cell and fits right, bottom and small viewport edges',()=>{
 const normal=statusPopoverPosition({left:100,top:100,bottom:132},{width:176,height:180},{width:1280,height:720});assert.equal(normal.top,138);assert.equal(normal.left,100);
 const edge=statusPopoverPosition({left:1200,top:650,bottom:682},{width:176,height:180},{width:1280,height:720});assert.equal(edge.top,464);assert.equal(edge.left,1096);
 const small=statusPopoverPosition({left:200,top:100,bottom:132},{width:176,height:220},{width:240,height:160});assert.ok(small.left+small.width<=232);assert.ok(small.top>=8);assert.equal(small.maxHeight,144);
});
