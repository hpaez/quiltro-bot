import type { MessageKey } from '../../i18n/types/i18n.types';
import type { BattlefieldView } from '../../business-logic/types/battlefield.types';
import type { BattlefieldGame } from '../../integrations/types/gametools.types';

/** Start of the id of the buttons of `/battlefield stats` (`battlefield:<view>:<game>:<name>`). */
export const BATTLEFIELD_BUTTON_PREFIX = 'battlefield:';

/** A game the user can pick in the `game` option. */
export interface BattlefieldGameChoice {
  /** Name shown in the list (`Battlefield 1`). */
  name: string;
  /** Code of the game sent to the command (`bf1`). */
  value: BattlefieldGame;
}

/** A button that switches the reply of `/battlefield stats` to one view. */
export interface BattlefieldViewButton {
  /** View the button shows. */
  view: BattlefieldView;
  /** Key of the text of the button, with its emoji. */
  label: MessageKey;
}
