const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const path = require('node:path');
const {createPinia, defineStore, setActivePinia} = require('pinia');
const {ref} = require('vue');

const source = readFileSync(path.join(__dirname, '../../../webapp-v4/apps/reception/store/ReceptionStore.js'), 'utf8');
const script = source.replace(/^import .*;?\s*$/gm, '').replace('export const useReceptionStore = ', 'const useReceptionStore = ');

/**
 * Creates a ReceptionStore with a reactive review count.
 * @return {{store: Object, setReviewsRequired: Function}}
 */
function createStore() {
  const reviewsRequired = ref(0);
  const dependencies = {
    defineStore,
    axios:              {},
    getAuthToken:       () => null,
    LOG_TYPE_FAIL:      0,
    LOG_TYPE_INFO:      1,
    LOG_TYPE_SUCCESS:   2,
    ReceptionLogEntry:  class {},
    get:                () => null,
    buildingStatus:     () => null,
    formatPrice:        () => null,
    useChallengesStore: () => ({get reviewsRequired() { return reviewsRequired.value; }})
  };
  const definition = new Function('deps', `const {${Object.keys(dependencies).join(',')}} = deps; ${script}\nreturn useReceptionStore;`)(dependencies);
  setActivePinia(createPinia());
  return {
    store:              definition(),
    setReviewsRequired: value => reviewsRequired.value = value
  };
}

test('shows the Challenges badge only while reviews are required', () => {
  const {store, setReviewsRequired} = createStore();
  const getChallengesItem = () => store.menuBarElements.find(item => item.route === 'challenges');

  assert.equal(getChallengesItem().badge, undefined);

  setReviewsRequired(3);
  assert.deepEqual(getChallengesItem().badge, {value: 3, severity: 'danger'});

  setReviewsRequired(0);
  assert.equal(getChallengesItem().badge, undefined);
});