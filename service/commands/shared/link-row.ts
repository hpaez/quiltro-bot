import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

/** A button that opens a web page. */
export interface LinkButton {
  label: string;
  url: string;
  emoji?: string;
}

/**
 * Builds a row of buttons that open web pages.
 *
 * @param links - The buttons, at most five (Discord's limit for a row).
 * @returns The row ready to be sent as `components`.
 */
export const buildLinkRow = (
  ...links: LinkButton[]
): ActionRowBuilder<ButtonBuilder> =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    links.map(({ label, url, emoji }) => {
      const button = new ButtonBuilder()
        .setStyle(ButtonStyle.Link)
        .setLabel(label)
        .setURL(url);

      return emoji ? button.setEmoji(emoji) : button;
    }),
  );
