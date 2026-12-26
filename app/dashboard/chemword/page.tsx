import { redirect } from 'next/navigation';

/** ChemWord moved to the games. Old links and shortcuts still come here. */
export default function Page() {
  redirect('/dashboard/games/chemword');
}
