import { istDayKey } from '@/lib/portal-date';

/** The right answer is written first; the screen mixes the order. */
export type QuizQuestion = { q: string; options: [string, string, string, string]; why: string };

export const QUIZ: QuizQuestion[] = [
  { q: 'Which number compares inertial forces with viscous forces in a flowing fluid?', options: ['Reynolds number', 'Prandtl number', 'Nusselt number', 'Froude number'], why: 'Re = ρvD/μ. A high value means inertia wins and the flow tends to be turbulent.' },
  { q: 'Flow in a round pipe is normally laminar below a Reynolds number of about…', options: ['2100', '210', '10,000', '100,000'], why: 'Below about 2100 the flow is laminar. Above about 4000 it is usually turbulent.' },
  { q: 'What drives separation in distillation?', options: ['Difference in volatility', 'Difference in density', 'Difference in particle size', 'Difference in colour'], why: 'The more volatile component collects in the vapour, so repeated boiling and condensing separates the mixture.' },
  { q: 'At total reflux, a distillation column needs…', options: ['The fewest stages', 'The most stages', 'No reboiler', 'Infinitely many stages'], why: 'At total reflux the operating lines lie on the 45° line, giving the minimum number of stages.' },
  { q: 'At minimum reflux, the number of stages needed is…', options: ['Infinite', 'Zero', 'One', 'The lowest possible'], why: 'The operating line touches the equilibrium curve at a pinch point, so the steps never get past it.' },
  { q: 'The McCabe–Thiele method assumes…', options: ['Constant molar overflow', 'Constant mass overflow', 'Zero reflux', 'Equal boiling points'], why: 'Constant molar overflow makes the operating lines straight.' },
  { q: 'A mixture that boils at constant composition is called…', options: ['An azeotrope', 'A eutectic', 'An isomer', 'An emulsion'], why: 'Vapour and liquid have the same composition, so ordinary distillation cannot separate it further.' },
  { q: 'At 1 atm, ethanol and water form an azeotrope at about what mass % of ethanol?', options: ['95.6%', '50%', '75%', '99.9%'], why: 'Going past about 95.6% needs another method, such as molecular sieves.' },
  { q: 'Fourier’s law describes heat transfer by…', options: ['Conduction', 'Convection', 'Radiation', 'Evaporation'], why: 'q = −k dT/dx: the heat flux is proportional to the temperature gradient.' },
  { q: 'Fick’s first law describes…', options: ['Molecular diffusion', 'Fluid friction', 'Heat radiation', 'Reaction rate'], why: 'J = −D dC/dx: the flux is proportional to the concentration gradient.' },
  { q: 'Radiation from a black body is proportional to absolute temperature raised to the power…', options: ['4', '1', '2', '3'], why: 'This is the Stefan–Boltzmann law: E = σT⁴.' },
  { q: 'For the same end temperatures, which arrangement gives the largest log mean temperature difference?', options: ['Counter-current flow', 'Co-current flow', 'Cross flow', 'All give the same'], why: 'Counter-current flow keeps a more even temperature difference along the exchanger.' },
  { q: 'The Prandtl number compares…', options: ['Momentum diffusivity with thermal diffusivity', 'Inertia with gravity', 'Convection with conduction', 'Buoyancy with viscosity'], why: 'Pr = ν/α = Cpμ/k.' },
  { q: 'The Schmidt number compares momentum diffusivity with…', options: ['Mass diffusivity', 'Thermal diffusivity', 'Surface tension', 'Gravity'], why: 'Sc = ν/D. It plays the part in mass transfer that Pr plays in heat transfer.' },
  { q: 'What is the main job of baffles on the shell side of a heat exchanger?', options: ['Direct the flow across the tubes and support them', 'Reduce the heat transfer area', 'Filter the fluid', 'Store heat'], why: 'Cross flow raises the shell-side heat transfer coefficient, and the baffles also keep the tubes from vibrating.' },
  { q: 'Dirt building up on heat exchanger surfaces is called…', options: ['Fouling', 'Flooding', 'Weeping', 'Priming'], why: 'Fouling adds thermal resistance, so designers include a fouling factor.' },
  { q: 'In a tray column, liquid leaking through the holes because of low vapour flow is called…', options: ['Weeping', 'Flooding', 'Foaming', 'Entrainment'], why: 'The vapour is too slow to hold the liquid on the tray.' },
  { q: 'In a column, flooding is caused by…', options: ['Too much vapour or liquid flow', 'Too little vapour flow', 'Too few trays', 'Low pressure in the feed pump'], why: 'Liquid can no longer drain down, so it builds up and the pressure drop rises sharply.' },
  { q: 'For a first-order reaction, the half-life…', options: ['Does not depend on the starting concentration', 'Doubles when the concentration doubles', 'Halves when the concentration doubles', 'Is always one hour'], why: 't½ = 0.693/k, which has no concentration in it.' },
  { q: 'For an isothermal reaction of positive order at the same conversion, which reactor needs less volume?', options: ['Plug flow reactor', 'Single stirred tank (CSTR)', 'Both need the same', 'It depends only on colour'], why: 'A CSTR runs at the low exit concentration everywhere, so its rate is lower and it needs more volume.' },
  { q: 'Many equal CSTRs in series behave more and more like…', options: ['A plug flow reactor', 'A batch still', 'One large CSTR', 'A settling tank'], why: 'Each tank adds a step in concentration. With many steps it becomes the smooth profile of a PFR.' },
  { q: 'A catalyst speeds up a reaction by…', options: ['Lowering the activation energy', 'Raising the equilibrium constant', 'Raising the temperature', 'Being used up'], why: 'It gives an easier path. The equilibrium itself does not move.' },
  { q: 'The Arrhenius equation relates the rate constant to…', options: ['Temperature', 'Pressure', 'Volume', 'pH'], why: 'k = A·exp(−Ea/RT).' },
  { q: 'The Haber process makes…', options: ['Ammonia', 'Sulphuric acid', 'Nitric acid', 'Soda ash'], why: 'N₂ + 3H₂ ⇌ 2NH₃ over an iron catalyst.' },
  { q: 'The Contact process makes…', options: ['Sulphuric acid', 'Ammonia', 'Chlorine', 'Urea'], why: 'SO₂ is oxidised to SO₃ over vanadium pentoxide.' },
  { q: 'The Ostwald process makes…', options: ['Nitric acid', 'Phosphoric acid', 'Methanol', 'Caustic soda'], why: 'Ammonia is oxidised over a platinum–rhodium catalyst.' },
  { q: 'The Solvay process makes…', options: ['Sodium carbonate', 'Sodium hydroxide', 'Calcium sulphate', 'Ammonium nitrate'], why: 'It uses brine and limestone, with ammonia recycled inside the process.' },
  { q: 'Electrolysis of brine in the chlor-alkali process gives chlorine, hydrogen and…', options: ['Sodium hydroxide', 'Sodium carbonate', 'Hydrochloric acid', 'Sodium sulphate'], why: 'Chlorine forms at the anode. Hydrogen and sodium hydroxide form at the cathode.' },
  { q: 'Urea is made from ammonia and…', options: ['Carbon dioxide', 'Carbon monoxide', 'Nitric acid', 'Methane'], why: 'They first form ammonium carbamate, which then loses water to give urea.' },
  { q: 'Synthesis gas is mainly a mixture of…', options: ['CO and H₂', 'CO₂ and N₂', 'CH₄ and O₂', 'NH₃ and H₂'], why: 'It is used to make methanol, hydrogen for ammonia, and liquid fuels.' },
  { q: 'A pump cavitates when…', options: ['The liquid pressure falls below its vapour pressure', 'The liquid is too cold', 'The outlet pipe is too wide', 'The motor is too small'], why: 'Vapour bubbles form at the suction and collapse inside the pump, damaging the impeller.' },
  { q: 'To avoid cavitation, the available NPSH should be…', options: ['Greater than the required NPSH', 'Less than the required NPSH', 'Zero', 'Equal to the discharge head'], why: 'The margin keeps the liquid at the impeller eye above its vapour pressure.' },
  { q: 'A centrifugal pump has to be filled with liquid before it starts. This is called…', options: ['Priming', 'Purging', 'Flashing', 'Pigging'], why: 'With air inside, the pump cannot create enough suction to lift the liquid.' },
  { q: 'By the affinity laws, the power of a centrifugal pump changes with speed raised to the power…', options: ['3', '1', '2', '4'], why: 'Flow goes with N, head with N² and power with N³.' },
  { q: 'Which meter reads the flow rate from the height of a float?', options: ['Rotameter', 'Orifice meter', 'Venturi meter', 'Pitot tube'], why: 'It keeps a nearly constant pressure drop, while the open area changes.' },
  { q: 'A pitot tube measures…', options: ['Velocity at a point', 'Average viscosity', 'Density', 'Total mass'], why: 'It compares stagnation pressure with static pressure at one point.' },
  { q: 'Which has the lower permanent pressure loss?', options: ['Venturi meter', 'Orifice meter', 'Both are equal', 'A half-closed valve'], why: 'The gradual widening of a venturi recovers most of the pressure.' },
  { q: 'Water is an example of which kind of fluid?', options: ['Newtonian', 'Shear-thinning', 'Bingham plastic', 'Shear-thickening'], why: 'Its viscosity does not change with the rate of shear.' },
  { q: 'Toothpaste needs a minimum stress before it flows. It behaves like…', options: ['A Bingham plastic', 'A Newtonian fluid', 'An ideal gas', 'An inviscid fluid'], why: 'Below its yield stress it acts like a solid.' },
  { q: 'Bernoulli’s equation is a balance of…', options: ['Mechanical energy', 'Mass', 'Moles', 'Electric charge'], why: 'Pressure, kinetic and potential energy along a streamline, without friction.' },
  { q: 'For laminar flow in a round pipe, the maximum velocity is how many times the average?', options: ['2', '1', '1.5', '4'], why: 'The velocity profile is a parabola with its peak at the centre.' },
  { q: 'In laminar pipe flow, the Darcy friction factor equals…', options: ['64/Re', '16/Re', 'Re/64', '0.079/Re'], why: 'The Fanning friction factor is four times smaller: 16/Re.' },
  { q: 'Stokes’ law gives the settling velocity of a small sphere. It changes with diameter raised to the power…', options: ['2', '1', '3', '0.5'], why: 'v = g·d²(ρp − ρ)/18μ, valid at very low particle Reynolds numbers.' },
  { q: 'The Ergun equation gives the pressure drop through…', options: ['A packed bed', 'An empty pipe', 'A pump', 'A cyclone'], why: 'It joins a viscous (laminar) term and an inertial (turbulent) term.' },
  { q: 'A cyclone separator works mainly by…', options: ['Centrifugal force', 'Magnetism', 'Filtration', 'Adsorption'], why: 'The spinning gas throws the heavier particles to the wall.' },
  { q: 'Which law of crushing works best for fine grinding?', options: ['Rittinger’s law', 'Kick’s law', 'Raoult’s law', 'Henry’s law'], why: 'Rittinger’s law says the energy depends on the new surface made. Kick’s law suits coarse crushing.' },
  { q: 'A 200 mesh sieve has openings of about…', options: ['74 micrometres', '7.4 micrometres', '740 micrometres', '2 millimetres'], why: 'A higher mesh number means more wires per inch and smaller openings.' },
  { q: 'Raoult’s law applies to…', options: ['Ideal solutions', 'Real gases at high pressure', 'Solids only', 'Plasmas'], why: 'The partial pressure is the mole fraction in the liquid times the pure vapour pressure.' },
  { q: 'Henry’s law describes…', options: ['How a gas dissolves in a liquid at low concentration', 'Heat lost by radiation', 'Flow in packed beds', 'Reaction order'], why: 'The amount dissolved is proportional to the partial pressure of the gas.' },
  { q: 'By Gibbs’ phase rule, how many degrees of freedom does pure water have at its triple point?', options: ['0', '1', '2', '3'], why: 'F = C − P + 2 = 1 − 3 + 2 = 0, so its temperature and pressure are fixed.' },
  { q: 'Throttling an ideal gas through a valve changes its temperature by…', options: ['Nothing', 'A large rise', 'A large fall', '10 K for each bar'], why: 'Throttling keeps enthalpy constant, and for an ideal gas enthalpy depends only on temperature.' },
  { q: 'A reversible adiabatic process is also…', options: ['Isentropic', 'Isothermal', 'Isobaric', 'Isochoric'], why: 'With no heat transfer and no irreversibility, the entropy stays constant.' },
  { q: 'In absorption, a component moves from…', options: ['Gas to liquid', 'Liquid to gas', 'Solid to gas', 'Liquid to solid'], why: 'The reverse, liquid to gas, is stripping.' },
  { q: 'Removing solute from a solid with a liquid solvent is called…', options: ['Leaching', 'Drying', 'Absorption', 'Sublimation'], why: 'Making coffee is an everyday example.' },
  { q: 'In drying, during the constant rate period…', options: ['The surface stays wet', 'The solid is fully dry', 'Heat transfer stops', 'Moisture increases'], why: 'Water evaporates as if from a free surface, until the critical moisture content is reached.' },
  { q: 'In air with 100% relative humidity, the wet-bulb temperature is…', options: ['Equal to the dry-bulb temperature', 'Above the dry-bulb temperature', 'Always 0 °C', 'Half the dry-bulb temperature'], why: 'No water can evaporate, so the wet bulb is not cooled.' },
  { q: 'In a PID controller, which action removes the steady offset?', options: ['Integral', 'Proportional', 'Derivative', 'None of them'], why: 'It keeps adding up the error until the error is zero.' },
  { q: 'What does HAZOP stand for?', options: ['Hazard and operability study', 'Hazardous operation permit', 'Heat and zone operation', 'High altitude zone of pressure'], why: 'A team uses guide words such as NO, MORE and LESS to find what could go wrong.' },
  { q: 'Which valve is generally preferred for controlling flow?', options: ['Globe valve', 'Gate valve', 'Check valve', 'Safety valve'], why: 'A gate valve is meant to be fully open or fully closed.' },
  { q: 'Which gas leaked in the Bhopal disaster of 1984?', options: ['Methyl isocyanate', 'Chlorine', 'Ammonia', 'Phosgene'], why: 'It changed how the chemical industry looks at process safety around the world.' },
];

/** Days since 1 January 1970, counted in India. The same question for everyone on the same day. */
export function quizDay(now: Date = new Date()): number {
  return Date.parse(`${istDayKey(now)}T00:00:00Z`) / 86_400_000;
}

export function questionFor(day: number): { question: QuizQuestion; order: number[] } {
  // 37 shares no factor with 60, so subjects are mixed and every question comes up before any repeats.
  const question = QUIZ[(day * 37) % QUIZ.length];
  const turn = (day * 7 + Math.floor(day / 4)) % 4;
  return { question, order: [0, 1, 2, 3].map((i) => (i + turn) % 4) };
}

export type QuizRecord = { day: number; choice: number; streak: number; best: number };

/** The streak counts days answered in a row, right or wrong. */
export function answer(before: QuizRecord | null, day: number, choice: number): QuizRecord {
  if (before?.day === day) return before;
  const streak = before?.day === day - 1 ? before.streak + 1 : 1;
  return { day, choice, streak, best: Math.max(streak, before?.best ?? 0) };
}

/** A streak is still alive today if yesterday was answered. */
export function currentStreak(record: QuizRecord | null, day: number): number {
  return record && record.day >= day - 1 ? record.streak : 0;
}
