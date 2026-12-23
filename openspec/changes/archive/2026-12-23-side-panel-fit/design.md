# Design

1. Raise the weight of the old rule in `hud.css`. Smallest edit, but the panel's box stays spread over three places.
2. A box of its own in `stations/sidePanel.css`, with the free space above and below as two values in `em`.

Chosen: 2. The title and the dock grow with the HUD scale, so distances in `em` follow them. All stations use the same panel element, so one rule covers them all. Windows with a width up to 780 or a height up to 440 pixels have no room beside or between; there the panel takes the full height, as before.
