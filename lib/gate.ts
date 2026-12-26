/** Practice in the style of GATE Chemical Engineering (CH). Written for the chapter; not past papers. */
export const TOPICS = {
  thermo: 'Process calculations and thermodynamics',
  fluid: 'Fluid mechanics and mechanical operations',
  heat: 'Heat transfer',
  mass: 'Mass transfer',
  reaction: 'Reaction engineering',
  control: 'Instrumentation and process control',
  design: 'Plant design and economics',
  tech: 'Chemical technology',
  math: 'Engineering mathematics',
} as const;
export type Topic = keyof typeof TOPICS;

export type Choice = { kind: 'choice'; topic: Topic; q: string; options: string[]; right: number; why: string };
export type Numeric = { kind: 'number'; topic: Topic; q: string; answer: number; unit: string; digits: number; why: string };
export type GateQuestion = Choice | Numeric;

/** The right answer is written first; the screen mixes the order. */
type Written = [topic: Topic, q: string, options: [string, string, string, string], why: string];

export const CHOICES: Written[] = [
  ['thermo', 'How many degrees of freedom does pure water have at its triple point?', ['0', '1', '2', '3'], 'Phase rule: F = C − P + 2 = 1 − 3 + 2 = 0.'],
  ['thermo', 'For an ideal gas, the Joule–Thomson coefficient is', ['Zero', 'Positive', 'Negative', 'Equal to R'], 'The enthalpy of an ideal gas depends only on temperature, so throttling does not change its temperature.'],
  ['thermo', 'For a reversible adiabatic process, which property stays constant?', ['Entropy', 'Enthalpy', 'Temperature', 'Internal energy'], 'dS = δQ/T for a reversible process, and δQ = 0.'],
  ['thermo', 'At equilibrium at constant temperature and pressure, which quantity is at its minimum?', ['Gibbs energy', 'Helmholtz energy', 'Entropy', 'Enthalpy'], '(dG) at constant T and P is zero or negative for any natural change.'],
  ['thermo', 'A material balance tie component is useful because it', ['Passes through the unit unchanged in one stream', 'Reacts completely', 'Is always the solvent', 'Has the highest flow rate'], 'It links two streams directly, such as nitrogen in combustion.'],
  ['thermo', 'The fugacity coefficient of an ideal gas is', ['1', '0', 'Infinity', 'Equal to its compressibility at the critical point'], 'For an ideal gas, fugacity equals pressure.'],

  ['fluid', 'In fully developed laminar flow in a round pipe, the maximum velocity is how many times the average?', ['2', '1.5', '1.22', '4'], 'The profile is a parabola: v = v_max(1 − r²/R²), whose average is v_max/2.'],
  ['fluid', 'For laminar flow in a pipe, the Darcy friction factor is', ['64/Re', '16/Re', '24/Re', '0.079/Re^0.25'], 'The Fanning factor is 16/Re; the Darcy factor is four times that.'],
  ['fluid', 'Cavitation in a centrifugal pump is avoided by keeping', ['Available NPSH above required NPSH', 'Required NPSH above available NPSH', 'Discharge pressure below suction pressure', 'The suction line as long as possible'], 'Otherwise liquid boils at the impeller eye and the bubbles collapse and damage it.'],
  ['fluid', 'At minimum fluidisation, the pressure drop across the bed equals', ['The buoyant weight of the bed per unit area', 'Zero', 'The dynamic pressure of the fluid', 'Twice the packed bed value'], 'The drag of the fluid just supports the particles.'],
  ['fluid', 'The energy to crush a solid is proportional to the new surface made, according to', ['Rittinger’s law', 'Kick’s law', 'Bond’s law', 'Stokes’ law'], 'Kick’s law uses the size reduction ratio; Bond’s law lies between the two.'],
  ['fluid', 'A fluid whose apparent viscosity falls as shear rate rises is', ['Pseudoplastic', 'Dilatant', 'Newtonian', 'Ideal'], 'Paint and ketchup are examples. The flow index n is below 1.'],

  ['heat', 'For fully developed laminar flow in a pipe with constant wall temperature, the Nusselt number is', ['3.66', '4.36', '0.023', '2.0'], 'It is 4.36 for constant heat flux.'],
  ['heat', 'The smallest Nusselt number for a sphere in a still fluid is', ['2', '0', '1', '3.66'], 'With no flow, heat leaves only by conduction, which gives Nu = 2.'],
  ['heat', 'Lumped analysis of a cooling solid is acceptable when the Biot number is', ['Below 0.1', 'Above 10', 'Exactly 1', 'Above 100'], 'Then resistance inside the solid is small, so its temperature is nearly uniform.'],
  ['heat', 'Compared with film condensation, dropwise condensation gives', ['A higher heat transfer coefficient', 'A lower heat transfer coefficient', 'The same coefficient', 'No heat transfer'], 'Much of the surface stays bare, so there is no liquid film in the way.'],
  ['heat', 'Adding insulation to a thin wire can raise its heat loss when the outer radius is below', ['k/h', 'h/k', '2k/h', 'h/2k'], 'The critical radius for a cylinder is k/h. For a sphere it is 2k/h.'],
  ['heat', 'In the Dittus–Boelter equation, the Nusselt number varies with Reynolds number to the power', ['0.8', '0.5', '0.33', '1.0'], 'Nu = 0.023 Re^0.8 Pr^n for turbulent flow in pipes.'],

  ['mass', 'On an x–y diagram, the feed line of a saturated liquid feed is', ['Vertical', 'Horizontal', 'Along the 45° line', 'Of slope −1'], 'q = 1, so the slope q/(q − 1) is infinite.'],
  ['mass', 'By penetration theory, the mass transfer coefficient varies with diffusivity to the power', ['0.5', '1', '0.67', '0'], 'Film theory gives 1, and boundary layer theory gives about 2/3.'],
  ['mass', 'For a gas that is very soluble in the liquid, absorption is controlled by', ['The gas film', 'The liquid film', 'Both films equally', 'The packing colour'], 'Ammonia in water is the usual example. The liquid offers little resistance.'],
  ['mass', 'If the absorption factor L/(mG) is much below 1, then adding more stages', ['Cannot give complete absorption', 'Always gives complete absorption', 'Lowers the liquid rate', 'Raises solubility'], 'The liquid saturates first, so recovery is limited to about the value of A.'],
  ['mass', 'At the plait point of a ternary liquid system', ['Both liquid phases have the same composition', 'The solvent is pure', 'Three phases exist', 'The solute is absent'], 'The tie line shrinks to a point there.'],
  ['mass', 'During the constant rate period of drying, the surface temperature is close to the', ['Wet-bulb temperature of the air', 'Dry-bulb temperature of the air', 'Boiling point of water', 'Dew point of the air'], 'Heat from the air is used up in evaporating surface water, when there is no other heat source.'],

  ['reaction', 'The rate constant of a second-order reaction has the units', ['L/(mol·s)', '1/s', 'mol/(L·s)', 'L²/(mol²·s)'], 'Rate = kC², so k = (mol/L·s)/(mol/L)².'],
  ['reaction', 'For A → R → S in series, the most R is made in', ['A plug flow reactor', 'A single stirred tank', 'A bubbling pond', 'Any reactor, equally'], 'Mixing exposes R to conditions where it reacts on, so back-mixing lowers its peak.'],
  ['reaction', 'With strong pore diffusion limitation, the apparent activation energy of a catalytic reaction is about', ['Half the true value', 'Twice the true value', 'Equal to the true value', 'Zero'], 'Rate then goes as √(k·D), so E falls to about E/2.'],
  ['reaction', 'The exit age distribution E(t) of an ideal stirred tank is', ['(1/τ)·exp(−t/τ)', 'A spike at t = τ', 'Constant with time', 't·exp(−t)'], 'Some fluid leaves at once and some stays very long.'],
  ['reaction', 'For parallel reactions where the wanted one has the higher order, it is best to keep the reactant concentration', ['High', 'Low', 'At zero', 'Equal to the product’s'], 'The ratio of rates rises with concentration, so use a PFR or batch reactor.'],
  ['reaction', 'For an exothermic reversible reaction, raising the temperature makes the equilibrium conversion', ['Fall', 'Rise', 'Stay the same', 'Reach 100%'], 'Le Chatelier: heat is a product here.'],

  ['control', 'A closed-loop system is stable when all roots of its characteristic equation', ['Have negative real parts', 'Have positive real parts', 'Are zero', 'Are imaginary'], 'Each root gives a term exp(st), which dies away only if the real part is negative.'],
  ['control', 'A second-order system with a damping ratio of 1 is', ['Critically damped', 'Underdamped', 'Overdamped', 'Undamped'], 'It gives the fastest response without overshoot.'],
  ['control', 'Dead time in a control loop', ['Reduces stability', 'Improves stability', 'Has no effect', 'Removes offset'], 'It adds phase lag without changing the gain.'],
  ['control', 'A thermocouple works by the', ['Seebeck effect', 'Hall effect', 'Venturi effect', 'Piezoelectric effect'], 'Two different metals joined at different temperatures give a voltage.'],
  ['control', 'Cascade control is most useful when', ['A disturbance can be measured and corrected in a faster inner loop', 'There is only one measurement', 'The process has no disturbance', 'The valve is always open'], 'The inner loop acts before the main variable is upset.'],

  ['design', 'The payback period is', ['Time to recover the fixed investment from cash flow', 'The useful life of the plant', 'Time to build the plant', 'The loan period'], 'It ignores the time value of money in its simple form.'],
  ['design', 'The discounted cash flow rate of return is the interest rate at which', ['Net present value is zero', 'Profit is highest', 'Tax is zero', 'Depreciation ends'], 'It is also called the internal rate of return.'],
  ['design', 'The best (economic) pipe diameter balances', ['Pipe cost and pumping cost', 'Pipe weight and length', 'Pressure and temperature', 'Labour and tax'], 'Wider pipes cost more but need less pumping power.'],
  ['design', 'Working capital is spent on', ['Raw material stock and day-to-day running', 'Buying the land', 'Erecting the reactors', 'Dismantling the plant'], 'It is recovered at the end of the project.'],

  ['tech', 'In the contact process, sulphur dioxide is oxidised over', ['Vanadium pentoxide', 'Iron', 'Nickel', 'Zeolite'], 'SO₂ + ½O₂ ⇌ SO₃.'],
  ['tech', 'Fluid catalytic cracking uses which catalyst?', ['Zeolite', 'Platinum gauze', 'Vanadium pentoxide', 'Raney nickel'], 'Its acid sites crack heavy oils to petrol and lighter products.'],
  ['tech', 'In the Ostwald process, ammonia is oxidised over', ['Platinum–rhodium gauze', 'Iron', 'Zeolite', 'Silica gel'], 'It gives nitric oxide, the first step to nitric acid.'],
  ['tech', 'The kraft pulping liquor contains mainly', ['Sodium hydroxide and sodium sulphide', 'Sulphuric acid and water', 'Sodium chloride and lime', 'Ammonia and urea'], 'They dissolve lignin and free the cellulose fibres.'],
  ['tech', 'Urea is made from ammonia and', ['Carbon dioxide', 'Nitric acid', 'Methane', 'Oxygen'], 'Through ammonium carbamate, which then loses water.'],
  ['tech', 'The octane number of n-heptane is', ['0', '50', '100', '−100'], 'Iso-octane is set at 100.'],

  ['math', 'The product of the eigenvalues of a square matrix equals its', ['Determinant', 'Trace', 'Rank', 'Order'], 'Their sum is the trace.'],
  ['math', 'The Laplace transform of exp(−at) is', ['1/(s + a)', '1/(s − a)', 'a/(s² + a²)', 's/(s + a)'], 'Integrate exp(−at)·exp(−st) from 0 to infinity.'],
  ['math', 'The Newton–Raphson method near a simple root converges', ['Quadratically', 'Linearly', 'Never', 'Cubically'], 'The error is roughly squared at each step.'],
  ['math', 'The curl of the gradient of any smooth scalar field is', ['Zero', 'One', 'The Laplacian', 'The field itself'], 'So a gradient field is irrotational.'],
  ['math', 'The integrating factor of dy/dx + P(x)y = Q(x) is', ['exp(∫P dx)', 'exp(∫Q dx)', '∫P dx', 'P/Q'], 'Multiplying by it turns the left side into the derivative of a product.'],
];

type Random = () => number;
const G = 9.81;
const R = 8.314;

/** A value from low to high in equal steps. */
function pick(random: Random, low: number, high: number, step: number): number {
  const count = Math.round((high - low) / step) + 1;
  return +(low + Math.min(count - 1, Math.floor(random() * count)) * step).toFixed(6);
}

const show = (value: number, digits = 3) => String(+value.toPrecision(digits));
const make = (topic: Topic, q: string, answer: number, unit: string, digits: number, why: string): Numeric => ({ kind: 'number', topic, q, answer, unit, digits, why });

/** Numerical problems. Every call gives new numbers, with the working. */
export const PROBLEMS: ((random: Random) => Numeric)[] = [
  (r) => {
    const x = pick(r, 10, 50, 5);
    return make('thermo', `Methane is burnt completely with ${x}% excess air. Air is 21 mol% oxygen. How many moles of air are supplied for each mole of methane?`, (2 / 0.21) * (1 + x / 100), 'mol', 2, `CH₄ + 2O₂ → CO₂ + 2H₂O. Air = (2/0.21)(1 + ${x / 100}).`);
  },
  (r) => {
    const feed = pick(r, 1000, 5000, 500), xf = pick(r, 5, 15, 1), xp = pick(r, 40, 60, 5);
    return make('thermo', `An evaporator concentrates ${feed} kg/h of a solution from ${xf} mass% to ${xp} mass% solids. How much water is evaporated?`, feed * (1 - xf / xp), 'kg/h', 0, `Solids are conserved: product = ${feed}×${xf}/${xp}. Water = feed − product.`);
  },
  (r) => {
    const hot = pick(r, 500, 900, 50), cold = pick(r, 300, 320, 5);
    return make('thermo', `What is the highest possible efficiency of a heat engine working between ${hot} K and ${cold} K?`, 100 * (1 - cold / hot), '%', 1, `Carnot: η = 1 − T_cold/T_hot = 1 − ${cold}/${hot}.`);
  },
  (r) => {
    const t = pick(r, 300, 400, 10), ratio = pick(r, 2, 10, 1);
    return make('thermo', `One mole of an ideal gas at ${t} K expands reversibly at constant temperature to ${ratio} times its volume. How much work does it do? (R = 8.314 J/mol·K)`, (R * t * Math.log(ratio)) / 1000, 'kJ', 2, `W = RT ln(V₂/V₁) = 8.314×${t}×ln ${ratio}.`);
  },
  (r) => {
    const v = pick(r, 0.5, 3, 0.25), d = pick(r, 25, 150, 25);
    return make('fluid', `Water (1000 kg/m³, 0.001 Pa·s) flows at ${v} m/s in a pipe of ${d} mm inside diameter. What is the Reynolds number?`, (1000 * v * d) / 1000 / 0.001, '', 0, `Re = ρvD/μ = 1000×${v}×${d / 1000}/0.001.`);
  },
  (r) => {
    const mu = pick(r, 0.05, 0.2, 0.05), v = pick(r, 0.2, 1, 0.2), l = pick(r, 10, 50, 10), d = pick(r, 20, 50, 10);
    return make('fluid', `Oil of viscosity ${mu} Pa·s flows in laminar flow at an average ${v} m/s through ${l} m of smooth pipe, ${d} mm inside diameter. What is the pressure drop?`, (32 * mu * v * l) / (d / 1000) ** 2 / 1000, 'kPa', 1, `Hagen–Poiseuille: ΔP = 32μvL/D² = 32×${mu}×${v}×${l}/${d / 1000}².`);
  },
  (r) => {
    const d = pick(r, 20, 60, 5), rho = pick(r, 1500, 2700, 100);
    return make('fluid', `A sphere of diameter ${d} µm and density ${rho} kg/m³ settles in water (1000 kg/m³, 0.001 Pa·s). Using Stokes’ law and g = 9.81 m/s², what is its terminal velocity?`, ((G * (d * 1e-6) ** 2 * (rho - 1000)) / (18 * 0.001)) * 1000, 'mm/s', 3, `v = gd²(ρₚ − ρ)/(18μ).`);
  },
  (r) => {
    const q = pick(r, 0.01, 0.05, 0.005), h = pick(r, 10, 40, 5), e = pick(r, 60, 80, 5);
    return make('fluid', `A pump lifts ${q} m³/s of water (1000 kg/m³) against a total head of ${h} m at ${e}% efficiency. What shaft power does it need? (g = 9.81 m/s²)`, (1000 * G * q * h) / (e / 100) / 1000, 'kW', 2, `P = ρgQH/η = 1000×9.81×${q}×${h}/${e / 100}.`);
  },
  (r) => {
    const k = pick(r, 0.5, 1.5, 0.1), dt = pick(r, 100, 500, 50), l = pick(r, 0.1, 0.3, 0.05);
    return make('heat', `A furnace wall ${l} m thick has conductivity ${k} W/m·K. Its faces differ by ${dt} °C. What is the steady heat flux?`, (k * dt) / l, 'W/m²', 0, `q = kΔT/L = ${k}×${dt}/${l}.`);
  },
  (r) => {
    const hin = pick(r, 120, 160, 10), hout = pick(r, 80, 100, 10), cin = pick(r, 20, 30, 5), cout = pick(r, 50, 70, 10);
    const a = hin - cout, b = hout - cin;
    return make('heat', `In a counter-current exchanger, the hot fluid cools from ${hin} to ${hout} °C and the cold fluid warms from ${cin} to ${cout} °C. What is the log mean temperature difference?`, a === b ? a : (a - b) / Math.log(a / b), '°C', 1, `Ends: ${hin} − ${cout} = ${a} and ${hout} − ${cin} = ${b}. ${a === b ? 'Both ends are equal, so the LMTD is that value.' : 'LMTD = (ΔT₁ − ΔT₂)/ln(ΔT₁/ΔT₂).'}`);
  },
  (r) => {
    const l1 = pick(r, 0.1, 0.2, 0.05), k1 = pick(r, 0.8, 1.4, 0.2), l2 = pick(r, 0.05, 0.1, 0.05), k2 = pick(r, 0.05, 0.1, 0.05), dt = pick(r, 200, 800, 100);
    return make('heat', `A wall has ${l1} m of brick (k = ${k1} W/m·K) and ${l2} m of insulation (k = ${k2} W/m·K). The outer faces differ by ${dt} °C. What is the heat flux?`, dt / (l1 / k1 + l2 / k2), 'W/m²', 1, `Resistances add: q = ΔT/(L₁/k₁ + L₂/k₂).`);
  },
  (r) => {
    const hot = pick(r, 600, 1000, 50), cold = pick(r, 300, 400, 50);
    return make('heat', `Two large parallel black plates are at ${hot} K and ${cold} K. What is the net radiant heat flux between them? (σ = 5.67×10⁻⁸ W/m²·K⁴)`, (5.67e-8 * (hot ** 4 - cold ** 4)) / 1000, 'kW/m²', 2, `q = σ(T₁⁴ − T₂⁴).`);
  },
  (r) => {
    const a = pick(r, 2, 3, 0.25), xf = pick(r, 0.4, 0.5, 0.05), xd = pick(r, 0.9, 0.98, 0.02);
    return make('mass', `A binary mixture of relative volatility ${a} is distilled. The feed is a saturated liquid with x = ${xf}, and the distillate has x = ${xd}. What is the minimum reflux ratio?`, (xd / xf - (a * (1 - xd)) / (1 - xf)) / (a - 1), '', 2, `R_min = [x_D/x_F − α(1 − x_D)/(1 − x_F)]/(α − 1).`);
  },
  (r) => {
    const a = pick(r, 2, 3, 0.25), xd = pick(r, 0.9, 0.98, 0.02), xb = pick(r, 0.02, 0.1, 0.02);
    return make('mass', `By the Fenske equation, how many ideal stages (reboiler included) are needed at total reflux for x_D = ${xd}, x_B = ${xb} and relative volatility ${a}? Give the value before rounding up.`, Math.log((xd / (1 - xd)) * ((1 - xb) / xb)) / Math.log(a), '', 2, `N = ln{[x_D/(1 − x_D)]·[(1 − x_B)/x_B]}/ln α.`);
  },
  (r) => {
    const p1 = pick(r, 120, 200, 10), p2 = pick(r, 40, 80, 10), x = pick(r, 0.2, 0.8, 0.1);
    return make('mass', `An ideal liquid mixture holds a mole fraction ${x} of A. At this temperature the vapour pressures of A and B are ${p1} and ${p2} kPa. What is the mole fraction of A in the vapour?`, (x * p1) / (x * p1 + (1 - x) * p2), '', 3, `Raoult: P = x·P_A + (1 − x)·P_B, and y = x·P_A/P.`);
  },
  (r) => {
    const y1 = pick(r, 0.04, 0.1, 0.01), rec = pick(r, 90, 99, 1), m = pick(r, 0.5, 1.5, 0.25);
    return make('mass', `A dilute gas with solute mole fraction ${y1} is scrubbed counter-currently with pure solvent to recover ${rec}% of the solute. Equilibrium is y = ${m}x. What is the minimum L/G?`, (m * rec) / 100, '', 3, `At the pinch the liquid leaves in equilibrium with the feed gas: (L/G)min = (y₁ − y₂)/(y₁/m) = m × recovery.`);
  },
  (r) => {
    const k = pick(r, 0.1, 0.5, 0.1), x = pick(r, 60, 90, 5), v = pick(r, 10, 50, 10);
    return make('reaction', `A first-order liquid reaction (k = ${k} min⁻¹) runs at ${v} L/min in one stirred tank to ${x}% conversion. What volume is needed?`, (v * (x / 100)) / (k * (1 - x / 100)), 'L', 0, `V = v₀X/[k(1 − X)].`);
  },
  (r) => {
    const k = pick(r, 0.1, 0.5, 0.1), x = pick(r, 60, 90, 5), v = pick(r, 10, 50, 10);
    return make('reaction', `A first-order liquid reaction (k = ${k} min⁻¹) runs at ${v} L/min in a plug flow reactor to ${x}% conversion. What volume is needed?`, (v / k) * Math.log(1 / (1 - x / 100)), 'L', 1, `V = (v₀/k)·ln[1/(1 − X)].`);
  },
  (r) => {
    const e = pick(r, 40, 90, 10), t1 = pick(r, 300, 320, 10), rise = pick(r, 10, 30, 10);
    return make('reaction', `A reaction has an activation energy of ${e} kJ/mol. By what factor does its rate constant rise from ${t1} K to ${t1 + rise} K? (R = 8.314 J/mol·K)`, Math.exp(((e * 1000) / R) * (1 / t1 - 1 / (t1 + rise))), '', 2, `k₂/k₁ = exp[(E/R)(1/T₁ − 1/T₂)].`);
  },
  (r) => {
    const k = pick(r, 0.01, 0.05, 0.01), c = pick(r, 1, 4, 0.5);
    return make('reaction', `A second-order reaction, −r = kC², has k = ${k} L/mol·min and starts at ${c} mol/L in a batch reactor. What is its half-life?`, 1 / (k * c), 'min', 1, `1/C − 1/C₀ = kt, so t½ = 1/(kC₀).`);
  },
  (r) => {
    const tau = pick(r, 5, 20, 1), t = pick(r, 5, 30, 5);
    return make('control', `A first-order instrument with a time constant of ${tau} s gets a step change. What percentage of the final change does it show after ${t} s?`, 100 * (1 - Math.exp(-t / tau)), '%', 1, `Response = 1 − exp(−t/τ) = 1 − exp(−${t}/${tau}).`);
  },
  (r) => {
    const kc = pick(r, 1, 8, 0.5), kp = pick(r, 0.5, 2, 0.5);
    return make('control', `A process of steady gain ${kp} is under proportional control with Kc = ${kc} and unity feedback. What is the offset for a unit step in set point?`, 1 / (1 + kc * kp), '', 3, `Offset = 1/(1 + Kc·Kp).`);
  },
  (r) => {
    const cost = pick(r, 10, 50, 5), scrap = pick(r, 1, 5, 1), n = pick(r, 5, 10, 1);
    return make('design', `Equipment costs ₹${cost} lakh and has a scrap value of ₹${scrap} lakh after ${n} years. What is the yearly straight-line depreciation?`, (cost - scrap) / n, 'lakh ₹', 2, `(Cost − scrap value)/life = (${cost} − ${scrap})/${n}.`);
  },
  (r) => {
    const cost = pick(r, 10, 50, 5), ratio = pick(r, 2, 5, 0.5);
    return make('design', `A reactor costs ₹${cost} lakh. By the six-tenths rule, what does one of ${ratio} times the capacity cost?`, cost * ratio ** 0.6, 'lakh ₹', 1, `Cost₂ = Cost₁ × (capacity ratio)^0.6.`);
  },
  (r) => {
    const p = pick(r, 1, 10, 1), i = pick(r, 6, 12, 1), n = pick(r, 3, 8, 1);
    return make('design', `₹${p} lakh is invested at ${i}% a year, compounded yearly. What is it worth after ${n} years?`, p * (1 + i / 100) ** n, 'lakh ₹', 2, `F = P(1 + i)ⁿ = ${p}×${show(1 + i / 100)}^${n}.`);
  },
  (r) => {
    const a = pick(r, 2, 30, 1), x = pick(r, 2, 6, 1);
    return make('math', `One Newton–Raphson step for the root of x² − ${a} = 0 starts from x₀ = ${x}. What is x₁?`, (x + a / x) / 2, '', 3, `x₁ = x₀ − f/f′ = (x₀ + ${a}/x₀)/2.`);
  },
  (r) => {
    const a = pick(r, 1, 6, 1), b = pick(r, 1, 6, 1), t = pick(r, 1, 3, 1);
    return make('math', `What is the integral of ${a}x² + ${b}x from x = 0 to x = ${t}?`, (a * t ** 3) / 3 + (b * t ** 2) / 2, '', 2, `${a}x³/3 + ${b}x²/2 at x = ${t}.`);
  },
  (r) => {
    const good = pick(r, 6, 9, 1), bad = pick(r, 2, 5, 1), all = good + bad;
    return make('math', `A box has ${good} good valves and ${bad} faulty ones. Two are taken without putting any back. What is the probability that both are good?`, (good * (good - 1)) / (all * (all - 1)), '', 3, `(${good}/${all})×(${good - 1}/${all - 1}).`);
  },
];

function written([topic, q, options, why]: Written, random: Random): Choice {
  const order = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { kind: 'choice', topic, q, options: order.map((i) => options[i]), right: order.indexOf(0), why };
}

/** GATE gives a range for numerical answers; within 2% (or the last digit asked for) counts as right. */
export function isRight(question: GateQuestion, given: number): boolean {
  if (question.kind === 'choice') return given === question.right;
  const slack = Math.max(Math.abs(question.answer) * 0.02, 0.6 * 10 ** -question.digits);
  return Number.isFinite(given) && Math.abs(given - question.answer) <= slack;
}

/** "1,250.5 " -> 1250.5. Not a number for anything else. */
export function readNumber(text: string): number {
  const plain = text.replace(/[,\s]/g, '').replace('−', '-');
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(plain) ? Number(plain) : NaN;
}

export function answerText(question: GateQuestion): string {
  if (question.kind === 'choice') return question.options[question.right];
  return `${question.answer.toLocaleString('en-IN', { maximumFractionDigits: question.digits })}${question.unit ? ` ${question.unit}` : ''}`;
}

/** A set of different questions, about half numerical, mixed across the topics asked for. */
export function questionSet(count: number, topic: Topic | null, random: Random = Math.random): GateQuestion[] {
  const shuffle = <T,>(items: T[]): T[] => items.map((item) => [random(), item] as const).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
  const words = shuffle(CHOICES.filter(([own]) => !topic || own === topic)).map((item) => written(item, random));
  const numbers = shuffle(PROBLEMS.map((problem) => problem(random)).filter((item) => !topic || item.topic === topic));
  const set: GateQuestion[] = [];
  while (set.length < count && (words.length || numbers.length)) {
    const from = (set.length % 2 ? numbers : words).length ? (set.length % 2 ? numbers : words) : words.length ? words : numbers;
    set.push(from.pop()!);
  }
  return set;
}

export type Marked = { question: GateQuestion; given: number | null };

/** One mark each. A wrong choice loses a third, as in GATE; numerical answers lose nothing. */
export function score(paper: Marked[]): { marks: number; right: number; wrong: number; skipped: number } {
  const result = { marks: 0, right: 0, wrong: 0, skipped: 0 };
  for (const { question, given } of paper) {
    if (given === null) result.skipped++;
    else if (isRight(question, given)) {
      result.right++;
      result.marks++;
    } else {
      result.wrong++;
      if (question.kind === 'choice') result.marks -= 1 / 3;
    }
  }
  return { ...result, marks: Math.round(result.marks * 100) / 100 };
}
