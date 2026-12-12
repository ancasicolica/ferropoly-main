const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {computed, reactive} = require('vue');
const {parse} = require('@vue/compiler-dom');

const source = fs.readFileSync(path.join(__dirname, '../../../webapp-v4/apps/check-in/components/challenges/CheckInChallenge.vue'), 'utf8');

test('challenge pictures react to uploads and exclude unrelated pictures', () => {
  const expression = source.match(/const challengePictures = computed\(\(\) => ([\s\S]*?)\);/)[1];
  const store = reactive({pictures: [
    {_id: 'one', challengeId: 'challenge-1'},
    {_id: 'two', challengeId: 'challenge-2'},
    {_id: 'three'}
  ]});
  const props = reactive({challenge: {_id: 'challenge-1'}});
  const pictures = computed(() => new Function('picBucketStore', 'props', `return ${expression}`)(store, props));

  assert.deepEqual(pictures.value.map(picture => picture._id), ['one']);
  store.pictures.push({_id: 'four', challengeId: 'challenge-1'});
  assert.deepEqual(pictures.value.map(picture => picture._id), ['one', 'four']);
  props.challenge._id = 'challenge-2';
  assert.deepEqual(pictures.value.map(picture => picture._id), ['two']);
  props.challenge._id = undefined;
  assert.deepEqual(pictures.value, []);
});

test('thumbnails and preview are inside the picture-proof section', () => {
  const template = source.match(/<template>([\s\S]*?)<\/template>\s*<script setup>/)[1];
  const root = parse(template);
  const article = root.children.find(node => node.tag === 'article');
  const section = article.children.find(node => node.props?.some(prop => prop.name === 'if' && prop.exp?.content === 'challenge.proof.picture'));
  const grid = section.children.find(node => node.props?.some(prop => prop.name === 'if' && prop.exp?.content === 'challengePictures.length'));
  assert.ok(grid);
  assert.match(template, /:src="picture\.thumbnail"/);
  assert.match(template, /:src="selectedPicture\.url"/);
  assert.ok(section.children.some(node => node.tag === 'PicturePreview'));
});