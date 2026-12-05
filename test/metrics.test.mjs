import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeStats } from '../src/media.mjs';

test('interaction counts preserve zero and platform shorthand; unavailable and unsafe values stay unknown',()=>{
  assert.deepEqual(normalizeStats({likes:'0',shares:'1.2万+',comments:'1,234'}),{likes:0,shares:'1.2万+',comments:1234});
  assert.deepEqual(normalizeStats({likes:'点赞',shares:null}),{likes:null,shares:null,comments:null});
  assert.deepEqual(normalizeStats({likes:-1,shares:{private:'data'},comments:'<script>alert(1)</script>'}),{likes:null,shares:null,comments:null});
  assert.deepEqual(normalizeStats({likes:1.5,shares:Infinity,comments:Number.MAX_SAFE_INTEGER+1}),{likes:null,shares:null,comments:null});
});
