import { TopBar } from '../components/TopBar.tsx';
import { footprint } from '../../../shared/emissions.ts';
import { Scene } from '../components/Scene.tsx';
import { FOOD_BY_ID } from '../data.ts';
import type { Nav } from '../router.ts';

const Link = ({ href, children }: { href: string; children: string }) => (
  <a className="link" href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

const food = FOOD_BY_ID.get('bananas');

export function About({ back }: { back: Nav['back'] }) {
  return (
    <>
      <section id="stage">
        <TopBar title="How the numbers work" onBack={back} />
        <h2 className="big">Real averages, added up</h2>
        {food && <Scene id="about" spec={{ kind: 'trail', key: 'about', food, stages: footprint(food, food.typicalGrams).stages }} className="nt bare" label="A small farm, with a road to a store and a home" />}
      </section>
      <section id="panel" aria-label="Details">
        <section>
          <h2>What CO2e means</h2>
          <p>Growing, making and moving food releases carbon dioxide (CO2) and other greenhouse gases, like methane from cows. CO2e turns them all into one number, so foods can be compared.</p>
        </section>
        <section>
          <h2>Where the numbers come from</h2>
          <p>Agribalyse, a public database from the French environment agency. Each food is split into six stages, from the farm to your kitchen.</p>
          <Link href="https://agribalyse.ademe.fr/">Agribalyse, ADEME, Licence Ouverte</Link>
        </section>
        <section>
          <h2>How we use them</h2>
          <p>We match your food to the closest one in the database, then multiply by its weight. AI helps with the matching and with reading receipts. It never makes up a number.</p>
        </section>
        <section>
          <h2>What they can't tell you</h2>
          <p>They're averages for a kind of food, not measurements of one exact product or brand. They're also French, so Canadian farms, power and distances will differ.</p>
        </section>
        <section>
          <h2>Brands</h2>
          <p>Most brand owners in this app are an AI's guess and are labelled that way. A few were checked against a source and show the link.</p>
        </section>
        <section>
          <h2>The driving comparison</h2>
          <p>A typical gas car releases about 400 g of CO2 per mile, or 250 g per kilometre.</p>
          <Link href="https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle">US EPA</Link>
        </section>
        <section>
          <h2>Your data</h2>
          <p>There's no account. Your basket and fridge stay on this device, and barcodes are read on your phone. A receipt photo is sent to an AI service to be read, and our server doesn't keep it. Cover card and loyalty numbers first. Meal ideas send the names of the foods in your fridge.</p>
          <p className="dim">Product names and barcodes come from <Link href="https://world.openfoodfacts.org/">Open Food Facts</Link>, under the ODbL licence.</p>
        </section>
      </section>
    </>
  );
}
