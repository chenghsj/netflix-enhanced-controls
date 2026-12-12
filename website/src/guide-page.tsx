import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { guide } from './guide'

export function Guide() {
  return (
    <article className="wrap article">
      <a className="text-link" href="/">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {guide.home}
      </a>
      <h1>{guide.heading}</h1>
      <p className="section-copy">{guide.intro}</p>
      <h2 id="defaults">{guide.overview}</h2>
      <Table aria-labelledby="defaults">
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{guide.action}</TableHead>
            <TableHead scope="col">{guide.key}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {guide.rows.map(([action, key]) => (
            <TableRow key={action}>
              <TableHead scope="row">{action}</TableHead>
              <TableCell>
                {key.split(' / ').map((combo) => (
                  <Kbd key={combo}>{combo}</Kbd>
                ))}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="notes">{guide.notes}</p>
      {guide.sections.map(([id, title, steps]) => (
        <section id={id} key={id}>
          <h2>{title}</h2>
          <ol>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      ))}
      <div className="actions">
        <Button asChild>
          <a href="/#demo">
            {guide.try} <ArrowRight data-icon="inline-end" />
          </a>
        </Button>
        <a className="text-link" href={guide.nativeUrl}>
          {guide.native}
        </a>
      </div>
    </article>
  )
}
