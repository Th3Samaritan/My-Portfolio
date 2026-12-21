# Cube Lab

Interactive 3×3 practice on the MAST Games page. The portfolio serves `index.html`, `lab.css` and the checked-in `app.js` directly from GitHub Pages. The parent Games page still uses `style.css`. Use relative paths for the portfolio deployment under `/My-Portfolio/`.

## Development

```sh
npm ci
npm test
npm run build
```

Check in source changes with the regenerated bundle and linked licence information. Three.js is distributed under the MIT licence in THIRD_PARTY_LICENSE.txt. There are no runtime CDN dependencies. Only the names of successfully recalled lessons are saved to local storage.

## Controls

- Patterns show the final state first. Play starts solved. Click any token to inspect its starting position. Use the lower memory guide to replay a short group. Switch Superflip to the repeating sequence to learn the three regrips.
- Space plays and pauses. Arrow keys step. Use the camera menu for front, back, top and bottom views, turn arrows, colour labels and piece highlighting in method lessons. Dragging changes only the camera.
- Practice accepts the displayed algorithm. Equivalent solutions are outside the scope of the recall drill. The timed free-play scramble is a practice sequence of 20 random turns. The first turn starts the clock.
- The speedsolving examples teach specific cases. CFOP, Roux, CFCE and Petrus are constructed from the inverse solve. ZZ uses Conrad Rider’s example. The 2.51 s study uses Stewy’s reconstruction with standard colours and teaching-speed playback.

## Implementation

The integer cubie state in core.mjs drives both the WebGL model and the projected Canvas fallback. Move interpolation rotates the affected pieces about their shared axis. Completion snaps the model to the precomputed next state. Tests cover all pattern cycles, reversal, exact Superflip equivalence, physical state validity and method checkpoints.

Pattern reference: https://cubeguide3d.com/en/patterns/print

Method references are linked from the respective lesson breakdowns, including https://lar5.com/cube/ and https://www.speedsolving.com/wiki/index.php/CFCE.
