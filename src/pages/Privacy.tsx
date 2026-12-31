import policy from '../lib/privacy.json';
import { Card, PageHeader } from '../components/ui';

export function Privacy() {
  return (
    <>
      <PageHeader title={policy.title} subtitle={`Last updated ${policy.updated}`} />
      <Card>
        {policy.sections.map(([heading, text]) => (
          <section key={heading} className="mb-4">
            <h2 className="font-semibold">{heading}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{text}</p>
          </section>
        ))}
        <p className="text-sm">Developer: {policy.developer}<br />Contact: {policy.contact}</p>
      </Card>
    </>
  );
}
