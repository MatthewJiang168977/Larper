import { ownWebsite } from './websites';

describe('ownWebsite', () => {
  it.each([
    'http://www.sundaescones.com/', 'https://sundaescones.com', 'WWW.SundaesCones.com/menu', 'http://www.fabulousfannys.com:80/?a=1',
    'http://www.a1recordshop.com/', 'http://stockvintage.com', 'https://joejrrestaurantnewyork.placesforlunch.online/', 'http://blueandgoldhomes.com/', 'http://www.airschampagneparlor.com',
  ])('drops %s: the domain is not the place\'s any more', (url) => expect(ownWebsite(url)).toBeNull());

  it.each(['https://notsundaescones.com', 'https://example.com/sundaescones.com', 'https://sundaescones.com.example.org'])(
    'keeps %s', (url) => expect(ownWebsite(url)).toBe(url),
  );

  it('has nothing to say about a place without one', () => expect(ownWebsite(null)).toBeNull());
});
