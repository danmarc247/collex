# Design: Overlay texts appear word by word

- **Look:** each word is an inline block that fades in through CSS with its own delay. The full text is in the page from the start, so line breaks, box size and screen readers are unaffected, and the fade runs on while a level is being built.
- **Pace:** 55 ms a word; texts of more than 16 words speed up to stay within 0.9 s. A conversation types a letter in 18 ms, about 108 ms for an average word.
- **Several texts:** one queue per screen. A text starts after the previous one, but waits 1.2 s at most.
- **Tone:** a 410 Hz sine of about 65 ms, louder than the typing tick and less than half as loud as a menu click. Tones that are late because the page was busy are left out.
- **Not included:** damage numbers, counters, menus and key hints. They must be readable at a glance.
