# Coelacanth Hydrostatic Research Sandbox

This is a reduced-order interactive model of *Latimeria chalumnae* movement and hydrostatic balance. It is meant for exploring hypotheses, not for publishing quantitative predictions.

## What It Models

- Near-neutral buoyancy across depth, based on the 190-400 m neutral range reported by Lauridsen et al.
- A small center-of-buoyancy / center-of-mass offset that produces pitch torque.
- Low-effort paired-fin stabilization and correction during passive drift.
- Diagonal paired-fin phase as a gait-fidelity proxy.
- Caudal-fin impulse as a brief fast-start disturbance rather than routine propulsion.

## Simplified Equations

- Relative buoyancy is interpolated in per mille across depth:
  - surface: +3.83 per mille
  - 190 m: +0.26 per mille
  - 400 m: -0.49 per mille
  - 700 m: approximately -1.32 per mille
- Buoyancy force proxy:
  - `F_b = relative_buoyancy / 1000 * mass * g`
- Hydrostatic pitch torque proxy:
  - `tau = mass * g * (cob_x * cos(theta) - cob_y * sin(theta))`
- Pitch dynamics:
  - `theta_ddot = (tau_hydro + tau_fin - damping * theta_dot) / inertia`
- Fin energy proxy:
  - `effort^2 * phase_penalty + tail_impulse^2`

## Source Anchors

- Fricke, H., Reinicke, O., Hofer, H., & Nachtigall, W. (1987). Locomotion of the coelacanth *Latimeria chalumnae* in its natural environment. *Nature*, 329, 331-333. https://doi.org/10.1038/329331a0
- Huby, A., Mansuit, R., Herbin, M., & Herrel, A. (2021). Revision of the muscular anatomy of the paired fins of the living coelacanth *Latimeria chalumnae*. *Biological Journal of the Linnean Society*, 133(4), 949-989. https://doi.org/10.1093/biolinnean/blab047
- Lauridsen, H., Pedersen, J. M. H., Ringgaard, S., & Moller, P. R. (2022). Buoyancy and hydrostatic balance in a West Indian Ocean coelacanth *Latimeria chalumnae*. *BMC Biology*, 20, 180. https://doi.org/10.1186/s12915-022-01354-8

## Important Caveats

- This is not computational fluid dynamics.
- Fin strokes are phase oscillators, not measured 3D fin kinematics.
- The pectoral/pelvic force split is qualitative, based on anatomy and mobility findings.
- The center offsets are exposed as tunable parameters because exact posture-dependent offsets vary with body geometry and depth.
- The unverified "Miyake 2026 / obag020" citation supplied in the prompt was not used as a model anchor.
