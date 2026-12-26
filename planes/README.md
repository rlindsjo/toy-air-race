# Toy planes

Seven rigged, animated toy planes for a flying acrobatics game.

- `models/`: the GLB files to import into the game
- `source/`: the Python scripts that generate the models

## Rebuild the models

    cd source
    pip install -r requirements.txt
    python3 airliner.py
    python3 spitfire.py
    python3 fleet.py            # the other five, or name one: python3 fleet.py whirlwind

Shapes and colours of the five newer planes are in `fleet_planes.py`. `fleet.py` reuses the rig and animation code in `airliner.py`, so keep them together.

## Rig

Axes: +Y up, +Z forward, +X is the plane's left.

- Bones: `root`, `body`, `body_front`, `body_rear`, `fin`, `wing1..3_L/R`, `tailplane_L/R` (not on the Me 163 S)
- Spinning parts, around Z: `prop`; `prop_L` and `prop_R` on the Whirlwind; `fan_L` and `fan_R` on the airliner
- Blend shapes, 0 to 1: `Stretch`, `Squash`, `Flatten`
- Animations: Idle, Flap, Boost, Bounce, BarrelRoll, TurnLeft, TurnRight
