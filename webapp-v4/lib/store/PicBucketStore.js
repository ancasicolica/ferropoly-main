/**
 *
 * Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
 * Created: 07.12.2025
 **/

import {defineStore} from 'pinia'
import axios from 'axios';
import {useTeamsStore} from './TeamsStore';
import {usePropertyStore} from './PropertyStore';
import {DateTime} from 'luxon';
import assign from 'lodash/assign';
import get from 'lodash/get';

export const usePicBucketStore = defineStore('PicBucket', {
  state:   () => ({
    pictures:                [],
    gameId:                  '',
    filterTeamId:            null,
    searchQuery:             null,
    sortAscending:           true,
    showHidden:              false,
    activePicturePropertyId: null,
    activePictureHidden:     false
  }),
  getters: {
    getPicturesForProperty: (state) => (propertyId) => {
      return state.pictures.filter(pic => pic.propertyId === propertyId);
    },
    getPicturesForTeam:     (state) => (teamId) => {
      return state.pictures.filter(pic => pic.teamId === teamId);
    }
  },
  actions: {
    /**
     * Fetches pictures from the server and updates the local pictures array.
     * The method builds a URL using the provided gameId and optionally a teamId,
     * fetches data from the API, and stores the resulting pictures.
     *
     * @param {Object} options - Options object for fetching pictures.
     * @param {string} [options.gameId] - The ID of the game to fetch pictures for.
     *                                     If provided, it updates the instance's gameId.
     * @param {string} [options.teamId] - The team ID to fetch pictures for,
     *                                     if applicable.
     * @return {Promise<void>} A promise that resolves once the pictures are successfully fetched and stored
     *                         or rejects in case of an error.
     */
    async fetchPictures(options = {}) {
      const self = this;
      if (options.gameId) {
        this.gameId = options.gameId;
      }
      let url = `/picbucket/${this.gameId}`;
      if (options.teamId) {
        url += `/${options.teamId}`;
      }
      try {
        const resp = await axios.get(url);
        for (const pic of resp.data) {
          this.addPicture(pic);
        }
        console.log('Pictures loaded', self.pictures);
      }
      catch (err) {
        console.warn(err);
      }
    },
    /**
     * Sets the pictures (for summary)
     * @param pictures
     */
    setPictures(pictures) {
      for (const pic of pictures) {
        this.addPicture(pic);
      }
    },
    /**
     * Assigns a property to a given picture by making a POST request to the server and updates the local picture's
     * location name.
     *
     * @param {Object} picture The picture object containing its details.
     * @param {string} propertyId The identifier of the property to assign to the picture.
     * @return {Promise<Object>} A promise that resolves to an object containing the success status and a message
     *   indicating the operation's result.
     */
    async assignProperty(picture, propertyId) {
      const picId         = get(picture, '_id', 'none');
      const propertyStore = usePropertyStore();
      try {
        await axios.post(`/picbucket/assign/${picId}`, {propertyId});
        const existingPic = this.pictures.find(e => e._id === picId);
        if (!existingPic) {
          console.warn('pic not found', picture);
          return {success: false, message: 'Das Bild konnte nicht aktualisiert werden: nicht gefunden.'};
        }

        const locationName = propertyStore.properties.get(propertyId)?.location.name;
        if (!locationName && propertyId) {
          // not ready yet
          return {success: null};
        }
        existingPic.locationName = locationName;

        if (propertyId) {
          return {success: true, message: `Das Bild wurde ${picture.locationName} zugewiesen.`};
        }
        return {success: true, message: `Die Ortsmarkierung des Bildes wurde gelöscht.`};
      }
      catch (err) {
        console.error(err);
        return {success: false, message: `Problem beim Speichern der Daten: "${err.message}"`}
      }
    },
    /**
     * Updates the visibility status of a given picture by sending a request to the server.
     *
     * @param {Object} picture - The picture object containing information about the picture.
     * @param {boolean} hidden - The desired hidden status for the picture (true to hide, false to unhide).
     * @return {Promise<Object>} A promise that resolves to an object containing the success status and message.
     */
    async setHiddenStatus(picture, hidden) {
      const picId = get(picture, '_id', 'none');
      try {
        await axios.post(`/picbucket/hide/${picId}`, {hidden})
        const existingPic = this.pictures.find(e => e._id === picId);
        if (!existingPic) {
          console.warn('pic not found', picture);
          return {success: false, message: 'Das Bild konnte nicht aktualisiert werden: nicht gefunden.'};
        }
        existingPic.hidden = hidden;

        if (hidden) {
          return {success: true, message: `Das Bild wurde ausgeblendet.`};
        } else {
          return {success: true, message: `Das Bild wird wieder eingeblendet.`};
        }
      }
      catch (err) {
        console.error(err);
        return {success: false, message: `Problem beim Speichern der Daten: "${err.message}"`}
      }
    },
    /**
     * Adds a picture to the PicBucket Store.
     *
     * @param {Object} pic The picture object to be added to the store.
     * @return {void} This method does not return a value.
     */
    addPicture(pic) {
      //console.log('Adding picture into PicBucket Store', pic);
      if (pic.uploaded === false) {
        const index = this.pictures.findIndex(e => e._id === pic._id);
        if (index !== -1) {
          this.pictures.splice(index, 1);
        }
        return;
      }

      const teamsStore    = useTeamsStore();
      const propertyStore = usePropertyStore();

      const existingPic = this.pictures.find(e => e._id === pic._id);
      if (existingPic) {
        assign(existingPic, pic)
        existingPic.teamName     = teamsStore.idToTeamName(pic.teamId);
        existingPic.locationName = propertyStore.properties.get(pic.propertyId)?.location.name;
        existingPic.timestamp    = DateTime.fromISO(pic.timestamp);
        // console.log('Updated existing pic', existingPic);
      } else {
        pic.teamName     = teamsStore.idToTeamName(pic.teamId);
        pic.locationName = propertyStore.properties.get(pic.propertyId)?.location.name;
        pic.timestamp    = DateTime.fromISO(pic.timestamp);
        this.pictures.push(pic);
      }
    }
  }

})
