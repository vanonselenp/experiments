# Horizon's Edge

A turn-based card battle over floating islands, for one player against one or two
computer rivals. Reimagines the Godot prototype of the same name in Three.js, with
new rules, art and code. You build the battlefield you fight on, and win by holding it.

## Mechanic
Every commander's tokens go into one bag. Draw a token and its owner takes one
action: play a card, activate a unit (move, then strike or use a power) or regroup.
Nobody is drawn more than twice in a row while another commander has tokens left.

- **Permanent cards.** Bridge, Raise land and Upgrade core sit beside the hand and are
  never used up, so there is always a way to build. Bridges and land cost 1 energy
  a hex. Upgrades cost 5: more health, wider deployment, veterans at level 3.
- **Cards are also fuel.** Burn any card for Essence, Voltage, Biomass or Flux.
  Paying with the right type triggers a card's surge; unit powers need a set type.
- **Build the map.** Raise land, throw skyways over the void, anchor new cores.
  Units deploy only beside a core, so forward cores matter.
- **Wake grey cores** by having the only units beside one when the round ends.
- **Grow.** Every 2 cores beyond the first add a token to the bag each round.
- **Break the map.** Meteors, gnawed bridges, pulls and blasts drop units into the void.
- **Dice.** Each die hits on 4+. High ground helps, cover hurts. Odds show first.
- **Shock** costs a whole token to shake off.
- **Veterans** (new): a unit that destroys something or takes a core by striking gains
  a die, a health and a full heal, up to twice. Units roll 2 extra dice at cores.
- **Capture, don't destroy.** A broken core changes hands with its island and buildings.
- **Claim the sky** (new): start a round with 7 cores (6 with two rivals) and still
  hold them at the next to win. The map starts with 7 and anchors add more. Everyone is warned and can break it.
  Land only falls because a player broke it. There is no timer.

Four factions, each on two energies: Brass Imperium, Nezumi Clans, Choir of the
Unmade, Verdant Works. Each has a commander, its own units and two signature cards.
A fallen commander returns to hand.

## Controls
- **Touch:** tap to choose, tap again to confirm. Drag pans; buttons zoom and turn.
  Portrait, one thumb. Pinch is optional.
- **Mouse:** click to choose and confirm, drag pans, wheel zooms, right-drag turns.
  R rotates land, Q/E turns the camera, Esc cancels, Space ends or regroups.
  B, L and U pick the permanent cards.

## Win / Lose
- **Win:** hold a claim for a full round, or be the last commander with a core.
- **Lose:** hold no cores.
- **Score:** none; the end screen reports rounds, kills and captures.

## Success criteria
Rules run without a browser and bots finish every match. No faction wins far more
than its share between bots. A match lasts roughly 10–25 minutes. The game resumes
after a reload from `horizons-edge:save`. Missing WebGL shows a message. No outside
network calls.

## Out of scope
Fog of war, online or shared-screen play, deck building, line of sight, stacked
islands, equipment cards, the other three factions, campaign, offline install.
