import { Link } from 'react-router';
import { t } from '../../i18n/en';

export function Component() {
  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-[2rem] leading-tight font-semibold">{t.notFound.title}</h1>
      <p className="mt-3 text-muted">{t.notFound.body}</p>
      <Link to="/" className="mt-6 inline-block font-semibold text-crimson-deep underline underline-offset-4">
        {t.notFound.back}
      </Link>
    </main>
  );
}
