# AgroVest PWA Icons

Place PNG icons here for full PWA installability:
- icon-72.png   (72×72)
- icon-96.png   (96×96)
- icon-128.png  (128×128)
- icon-192.png  (192×192) ← required for Android install banner
- icon-384.png  (384×384)
- icon-512.png  (512×512) ← required for splash screen

Generate from icon.svg using:
  npx sharp-cli -i icon.svg -o icon-192.png resize 192 192
  npx sharp-cli -i icon.svg -o icon-512.png resize 512 512

Or use https://realfavicongenerator.net with icon.svg as input.
