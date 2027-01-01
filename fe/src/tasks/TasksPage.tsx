import { ButtonLink } from '../ui/Button'
import { Card } from '../ui/Facts'
import { LinkRow, List } from '../ui/List'
import { LoadFailed, Loading, Page } from '../ui/Page'
import { Progress } from '../ui/Progress'
import { useTasks } from './useTasks'

/** The next thing to do is large. The rest waits below it. */
export function TasksPage() {
  const { tasks, error, refetch } = useTasks()
  if (error) return <LoadFailed error={error} onRetry={refetch} />
  if (!tasks) return <Loading />
  const [first, ...others] = tasks
  return (
    <Page title="Việc cần làm">
      {!first ? (
        <p className="px-4 py-8 text-center text-ink-soft">Không còn việc nào.</p>
      ) : (
        <div className="flex flex-col gap-5">
          <Card>
            <p className="font-bold text-[24px] leading-tight">{first.title}</p>
            <p className="mt-1 text-ink-soft">{first.detail}</p>
            {first.progress !== undefined && <Progress value={first.progress} />}
            <ButtonLink look="primary" to={first.to} className="mt-5 w-full">
              {first.button}
            </ButtonLink>
          </Card>
          {others.length > 0 && (
            <List>
              {others.map(({ title, detail, to }) => (
                <LinkRow key={title} to={to} title={title} detail={detail} />
              ))}
            </List>
          )}
        </div>
      )}
    </Page>
  )
}
