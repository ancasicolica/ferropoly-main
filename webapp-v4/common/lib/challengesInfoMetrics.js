/**
 * Challenge information metric calculations for Ferropoly Editor.
 * Copyright (c) 2026 Christian Kuster, CH-8342 Wernetshausen, christian@kusti.ch
 * Created: 28.12.2026
 */

/**
 * Converts a scheduling value to milliseconds while treating HH:mm strings as same-day times.
 * @param {Date|string|number} value
 * @return {number}
 */
function getSchedulingTime(value) {
  if (typeof value === 'string') {
    const timeMatch = value.match(/^(\d{2}):(\d{2})$/);
    if (timeMatch) {
      const hours = Number(timeMatch[1]);
      const minutes = Number(timeMatch[2]);
      if (hours > 23 || minutes > 59) {
        return NaN;
      }
      return (hours * 60 + minutes) * 60000;
    }
  }
  return new Date(value).getTime();
}

/**
 * Calculates the values displayed on the challenge information page.
 * @param {{challenges?: object[], gameParams?: object, scheduling?: object, pricelist?: object[], gameplayLoaded?: boolean}} data
 * @return {{challengeCount: number, gameRounds: number|null, maximumReward: number, averageRewardPerRound: number|null, averageRewardColor: string|null, highestHotelRent: number|null}}
 */
function calculateChallengeInfoMetrics({
  challenges = [],
  gameParams = {},
  scheduling = {},
  pricelist = [],
  gameplayLoaded = true
} = {}) {
  const challengeList = Array.isArray(challenges) ? challenges : [];
  const maximumReward = challengeList.reduce((total, challenge) => {
    const reward = challenge?.reward?.max;
    return total + (typeof reward === 'number' && Number.isFinite(reward) && reward >= 0 ? reward : 0);
  }, 0);

  let gameRounds = null;
  let highestHotelRent = null;
  if (gameplayLoaded) {
    const start = scheduling?.gameStart == null ? NaN : getSchedulingTime(scheduling.gameStart);
    const end = scheduling?.gameEnd == null ? NaN : getSchedulingTime(scheduling.gameEnd);
    const interval = gameParams?.interestInterval;
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start &&
        typeof interval === 'number' && Number.isFinite(interval) && interval > 0) {
      gameRounds = Math.floor((end - start) / 60000 / interval);
    }

    const properties = Array.isArray(pricelist) ? pricelist : [];
    let highestPricedProperty = null;
    properties.forEach(property => {
      const price = property?.pricelist?.price;
      if (typeof price === 'number' && Number.isFinite(price) &&
          (!highestPricedProperty || price > highestPricedProperty.pricelist.price)) {
        highestPricedProperty = property;
      }
    });
    const hotelRent = highestPricedProperty?.pricelist?.rents?.hotel;
    if (typeof hotelRent === 'number' && Number.isFinite(hotelRent)) {
      highestHotelRent = hotelRent;
    }
  }

  const averageRewardPerRound = gameRounds > 0 ? maximumReward / gameRounds : null;
  let averageRewardColor = null;
  if (averageRewardPerRound !== null && highestHotelRent > 0) {
    const rentRatio = averageRewardPerRound / highestHotelRent;
    if (rentRatio > 2) {
      averageRewardColor = 'red';
    }
    else if (rentRatio < 0.5 || rentRatio > 1.2) {
      averageRewardColor = 'orange';
    }
    else {
      averageRewardColor = 'green';
    }
  }

  return {
    challengeCount: challengeList.length,
    gameRounds,
    maximumReward,
    averageRewardPerRound,
    averageRewardColor,
    highestHotelRent
  };
}

export {calculateChallengeInfoMetrics};