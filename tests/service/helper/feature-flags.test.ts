import { afterEach, describe, expect, it } from 'vitest';
import { isAvailable } from '../../../service/commands';
import * as ping from '../../../service/commands/ping';
import { config } from '../../../service/helper/config';
import { isFeatureEnabled } from '../../../service/helper/feature-flags';

afterEach(() => {
  config.FEATURE_FLAGS = undefined;
});

describe('isFeatureEnabled', () => {
  it('[ERROR] is off when the variable is missing or lists others', () => {
    expect(isFeatureEnabled('plate')).toBe(false);

    config.FEATURE_FLAGS = 'plates,music-tts';
    expect(isFeatureEnabled('plate')).toBe(false);
  });

  it('[SUCCESS] is on when the variable lists it', () => {
    config.FEATURE_FLAGS = 'music-tts, plate';

    expect(isFeatureEnabled('plate')).toBe(true);
  });
});

describe('isAvailable', () => {
  it('[ERROR] hides a command whose flag is off', () => {
    expect(isAvailable({ ...ping, flag: 'plate' })).toBe(false);
  });

  it('[SUCCESS] shows finished commands and the ones whose flag is on', () => {
    config.FEATURE_FLAGS = 'plate';

    expect(isAvailable(ping)).toBe(true);
    expect(isAvailable({ ...ping, flag: 'plate' })).toBe(true);
  });
});
