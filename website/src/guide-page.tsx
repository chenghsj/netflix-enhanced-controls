import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { guides, type GuideKey } from './guide'
import { Keys } from './key'

export function Guide({ page }: { page: GuideKey }) {
  const guide = guides[page]
  const related = Object.values(guides).filter((item) => item !== guide)
  return (
    <div className="guide">
      <article>
        <nav className="crumbs" aria-label="Breadcrumb">
          <a href="/">Home</a> <span aria-hidden="true">/</span> <span aria-current="page">{guide.label}</span>
        </nav>
        <h1>{guide.heading}</h1>
        <p className="intro">{guide.intro}</p>
        <h2 id="defaults">{guide.overview}</h2>
        <Table aria-labelledby="defaults">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Action</TableHead>
              <TableHead scope="col">Default shortcut</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {guide.rows.map(([action, key]) => (
              <TableRow key={action}>
                <TableHead scope="row">{action}</TableHead>
                <TableCell>
                  <Keys text={key} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="note">{guide.notes}</p>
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
        <div className="next">
          <Button asChild size="lg">
            <a href="/#install">Get the extension</a>
          </Button>
          {page === 'guide' ? (
            <a href="https://help.netflix.com/en/node/24855">Netflix’s built-in keyboard shortcuts</a>
          ) : (
            <a href="/#demo">Try a shortcut on the homepage</a>
          )}
        </div>
      </article>
      <aside>
        <nav aria-label="On this page">
          <h2>On this page</h2>
          <a href="#defaults">{guide.overview}</a>
          {guide.sections.map(([id, title]) => (
            <a href={`#${id}`} key={id}>
              {title}
            </a>
          ))}
        </nav>
        <nav aria-label="Related guides">
          <h2>Other guides</h2>
          {related.map((item) => (
            <a href={item.path} key={item.path}>
              {item.label}
            </a>
          ))}
        </nav>
      </aside>
    </div>
  )
}
