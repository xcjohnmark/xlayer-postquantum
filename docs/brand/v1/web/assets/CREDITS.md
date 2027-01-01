# Credits for the website's assets

| File | What | Source | Author | Licence |
|---|---|---|---|---|
| `iphone-17-pro.webp`, `iphone-17-pro.png` | Front render of a 3D iPhone 17 Pro model, used as the phone frame | [Sketchfab: "iPhone 17 Pro"](https://sketchfab.com/3d-models/iphone-17-pro-4541aa8a28324b33a2baaf81d263aaec) | [Ranguel](https://sketchfab.com/Ranguel) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

**Changes made:** rendered front-on with an orthographic camera and studio lighting (three.js); frame recoloured
from silver to a deep blue; the screen and the model's Dynamic Island made transparent (the page draws its own
island); cropped. The model is fan-made, not an Apple asset.

**What the licence asks of us:** keep the credit line in the site footer (title, author, source link, licence link,
and that we changed it). Commercial use and changes are allowed. "iPhone" is Apple's trademark; the footer says
Pouch is not affiliated with Apple.

**To re-render** (another colour or size): load the `.glb` from the Sketchfab page in three.js, hide the `Glass`
mesh, give `OLED` and `OLED_off` a material that writes zero alpha (`NoBlending`, `depthFunc: AlwaysDepth`,
double-sided), set the `Anodized_aluminum` colour, and render with an orthographic camera looking at the screen
side at 1240 × 2520. The screen opening is then 19.18 pt in and 15.49 pt down on a 440.36 × 902.84 pt frame,
which is what `web.css` assumes.
