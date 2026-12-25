const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {computed, reactive} = require('vue');
const {parse} = require('@vue/compiler-dom');

const source = fs.readFileSync(path.join(__dirname, '../../../webapp-v4/apps/check-in/components/challenges/CheckInChallengePictures.vue'), 'utf8');
const challenge = fs.readFileSync(path.join(__dirname, '../../../webapp-v4/apps/check-in/components/challenges/CheckInChallenge.vue'), 'utf8');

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
  const pictureProof = root.children.find(node => node.tag === 'div' && node.props?.some(prop => prop.name === 'if' && prop.exp?.content === 'challenge.proof.picture || challenge.proof.video'));
  const gallery = pictureProof.children.find(node => node.tag === 'section' && node.props?.some(prop => prop.name === 'if' && prop.exp?.content === 'challengePictures.length'));
  assert.ok(gallery);
  assert.match(template, /:src="picture\.thumbnail"/);
  assert.match(template, /:src="selectedPicture\.url"/);
  assert.ok(pictureProof.children.some(node => node.tag === 'PicturePreview'));
});

test('challenge sections keep text entry before media and submitted texts after media', () => {
  const textFormIndex = challenge.indexOf('<CheckInChallengeTextForm');
  const picturesIndex = challenge.indexOf('<CheckInChallengePictures');
  const textListIndex = challenge.indexOf('<CheckInChallengeTextList');

  assert.ok(textFormIndex >= 0);
  assert.ok(picturesIndex >= 0);
  assert.ok(textListIndex >= 0);
  assert.ok(textFormIndex < picturesIndex);
  assert.ok(picturesIndex < textListIndex);
});

test('media controls and proof labels follow separate picture and video flags', () => {
  assert.match(challenge, /v-if="challenge\.proof\.picture">Bild</);
  assert.match(challenge, /v-if="challenge\.proof\.video">Video</);
  assert.match(source, /v-if="challenge\.proof\.picture \|\| challenge\.proof\.video"/);
  assert.equal((source.match(/v-if="challenge\.proof\.picture"/g) || []).length, 1);
  assert.match(source, /<ImageUploadInputs v-if="challenge\.proof\.picture"/);
  assert.match(source, /v-if="challenge\.proof\.video"/);
});

test('selection rejects unrequested, mismatched and unsupported media', () => {
  const script = source.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^import .*;\s*$/gm, '');
  const props = {challenge: {_id: 'c', proof: {picture: true, video: false}, schedule: {end: 'end'}}, canContribute: true};
  const uploads = [];
  const errors = [];
  const deps = {computed, ref: value => ({value}), defineProps: () => props,
    inject: () => ({value: {onFileSelect: (...args) => uploads.push(args)}}),
    useGameplayStore: () => ({gameActive: true}), usePicBucketStore: () => ({pictures: []}),
    useToast: () => ({add: error => errors.push(error)})};
  const select = new Function('deps', `const {${Object.keys(deps).join(',')}} = deps; ${script}; return uploadPicture;`)(deps);
  const event = type => ({files: [{type}]});
  select(event('image/jpeg'), 'picture');
  select(event('video/mp4'), 'picture');
  select(event('video/mp4'), 'video');
  select(event(''), 'picture');
  props.challenge.proof.video = true;
  select(event('video/avi'), 'video');
  select(event('video/webm'), 'video');
  props.challenge.proof.picture = false;
  select(event('image/png'), 'picture');
  select(event('image/png'), 'video');
  select({files: [{type: 'video/mp4', size: 250000001}]}, 'video');
  select({files: []}, 'video');
  props.challenge.proof.video = false;
  select(event('video/mp4'), 'video');
  props.canContribute = false;
  select(event('image/png'), 'picture');
  assert.equal(uploads.length, 2);
  assert.equal(errors.length, 9);
});