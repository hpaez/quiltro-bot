import axios from 'axios';
import {
  City,
  Weather,
  AutocompleteResponse,
  ForecastResponse,
} from './accuweather.types';

const API_DOMAIN = 'dataservice.accuweather.com';
const BASE_URL = `https://${API_DOMAIN}/`;
const API_KEY = process.env.ACCUWEATHER_API_KEY;
const locale = 'es-cl';

export async function search(searchParam: string): Promise<City> {
  try {
    const endpoint = `${BASE_URL}/locations/v1/cities/autocomplete?apikey=${API_KEY}&q=${encodeURIComponent(
      searchParam,
    )}&language=${locale}`;

    const headers = {
      'content-type': 'text/json',
    };

    const { data } = await axios.get<AutocompleteResponse[]>(endpoint, {
      headers,
    });

    return {
      key: data[0].Key,
      name: data[0].LocalizedName,
      country: data[0].Country.LocalizedName,
      region: data[0].AdministrativeArea.LocalizedName,
    };
  } catch (error) {
    throw new Error('Hubo un error al buscar tu ciudad en AccuWeather :c');
  }
}

export async function dailyForecast(cityKey: number): Promise<Weather> {
  try {
    const endpoint = `${BASE_URL}/forecasts/v1/daily/1day/${cityKey}?apikey=${API_KEY}&language=${locale}&details=true&metric=true`;

    const headers = {
      'content-type': 'text/json',
    };

    const { data } = await axios.get<ForecastResponse[]>(endpoint, { headers });

    return {
      temperatureMaximum: data[0].DailyForecasts[0].Temperature.Maximum.Value,
      temperatureMinimum: data[0].DailyForecasts[0].Temperature.Minimum.Value,
      icon: data[0].DailyForecasts[0].Day.Icon,
      phrase: data[0].DailyForecasts[0].Day.IconPhrase,
      wind: data[0].DailyForecasts[0].Day.Wind.Speed.Value,
      windUnit: data[0].DailyForecasts[0].Day.Wind.Speed.Unit,
      windLocalized: data[0].DailyForecasts[0].Day.Wind.Direction.Localized,
      windGust: data[0].DailyForecasts[0].Day.WindGust.Speed.Value,
      windGustUnit: data[0].DailyForecasts[0].Day.WindGust.Speed.Unit,
      windGustLocalized:
        data[0].DailyForecasts[0].Day.WindGust.Direction.Localized,
      probabilityPrecipitation:
        data[0].DailyForecasts[0].Day.PrecipitationProbability,
      probabilityThunderstorm:
        data[0].DailyForecasts[0].Day.ThunderstormProbability,
      indexUV: data[0].DailyForecasts[0].AirAndPollen[0].Value,
      categoryUV: data[0].DailyForecasts[0].AirAndPollen[0].Category,
      website: data[0].DailyForecasts[0].Link,
    };
  } catch (error) {
    throw new Error(
      'Hubo un error al buscar la temperatura de tu ciudad en AccuWeather :c',
    );
  }
}
