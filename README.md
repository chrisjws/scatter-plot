# Balcony Drop

You are on a balcony. You have a log. The wind is blowing at the building. What wind lands the log on
a balcony below?

**[Play it](https://chrisjws.github.io/scatter-plot/)**

<img src="docs/screenshot.png" width="320" alt="The game: a stick figure on a plank above four balconies, a dotted trail, and a neighbor on the 3rd floor saying HEY!">

- **Play:** set a steady wind, or watch a meter 100 yards upwind and time the gust.
- **Odds:** 6,000 simulated drops for each way of deciding when to let go.
- **Math:** how the model works, and a proof that a small gap only reaches the next balcony.
- **Paper:** the same thing, as an overachieving master's thesis.
- **About:** how this happened, with a comic.

Any scenario can be shared as a link. The same link always gives the same wind.

## Run it

You need Node 22.12 or newer.

```bash
npm install
npm run dev
```

| Command                 | What it does                                               |
| ----------------------- | ---------------------------------------------------------- |
| `npm run build`         | Type-checks, then builds to `dist/`                        |
| `npm test`              | Unit tests                                                 |
| `npm run test:coverage` | Unit tests with coverage of the physics                    |
| `npm run test:e2e`      | Browser tests (first run `npx playwright install`)         |
| `npm run lint`          | ESLint and Prettier                                        |
| `npm run images`        | Redraws the link preview, icon and screenshot from a build |

It is a static site with no backend, no tracking and no runtime dependencies apart from self-hosted
fonts. Pushing to `main` deploys it to GitHub Pages. If you rename or fork the repository, update
`repo.config.ts`.

## The model, briefly

- A 6 by 1.25 inch log falls under gravity with quadratic air drag. Drag depends on which way the log
  points, and on air density, which depends on humidity and elevation.
- For each floor, the program finds the range of steady winds that clears every rail on the way down
  and still lands inside.
- Gusts follow a standard spectrum of wind turbulence. They partly fall apart between the meter and
  the balcony, so what arrives is close to what was measured but not the same.

[`docs/PHYSICS.md`](docs/PHYSICS.md) has every equation and number.
[`docs/PROOF.md`](docs/PROOF.md) has the proof.

## Known limits

- Air slows down near a wall, and that is not modeled. As a rough estimate, the forecast wind could
  need to be 2 to 5 times higher.
- The log starts with no sideways or downward speed. A small push changes the answer.
- Slab thickness is ignored.
- The log's size and density, and two drag coefficients, are estimates.
- There is no breakup, bending, lift or updraft, and the wind is the same at every height.

## Dedication

To the prick downstairs who never failed to issue a noise complaint. Fuck you.

## License

[MIT](LICENSE). The bundled fonts have their own licenses: Patrick Hand under the
[SIL Open Font License](public/fonts/OFL.txt), and the math fonts under
[KaTeX's MIT license](public/fonts/KaTeX-LICENSE.txt).

For amusement and arithmetic. Please use a bathroom.
