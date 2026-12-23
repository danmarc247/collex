## Decisions

- One stylesheet, `src/game/hud/fonts.css`, declares every face with its `unicode-range`. The packages' own subset files carry no range, so the browser loaded all Noto Sans subsets at once.
- Only WOFF2, and only Latin, Latin Extended and (Inter, Noto Sans) Greek: the texts of the game use nothing else.
- Bodoni Moda is the variable cut with the optical size axis, limited to weights 400 to 600 as before. The package calls the family "Bodoni Moda Variable"; our face keeps the name the styles use.
- Bold Inter stays synthesised from weight 500, as with the Google link. A real bold would change the look and is the owner's call.
