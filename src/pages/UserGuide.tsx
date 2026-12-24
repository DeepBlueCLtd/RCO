import type React from 'react'
import { useEffect, useMemo } from 'react'
import {
  Box,
  Card,
  CardContent,
  Link,
  type SxProps,
  TextField,
  type Theme,
  Typography
} from '@mui/material'
import { Title } from 'react-admin'
import {
  Link as RouterLink,
  useParams,
  useSearchParams
} from 'react-router-dom'
import { guide, images } from '../userGuide/content'
import {
  createSearch,
  type GuideResult,
  guidePath,
  GUIDE_PATH
} from '../userGuide/guide'
import GuideMarkdown from '../userGuide/GuideMarkdown'

const search = createSearch(guide.sections)

const contentSx: SxProps<Theme> = (theme) => ({
  ...theme.typography.body1,
  flex: 1,
  minWidth: 0,
  maxWidth: '85ch',
  // the app bar covers the top of the window
  '& h1, & h2, & h3': { scrollMarginTop: '64px', lineHeight: 1.3 },
  '& h1': { fontSize: '1.75rem', marginTop: 0 },
  '& h2': { fontSize: '1.3rem', marginTop: '2em' },
  '& li': { marginBottom: '0.4em' },
  '& img': {
    display: 'block',
    maxWidth: '100%',
    border: `1px solid ${theme.palette.divider}`
  },
  '& table': { borderCollapse: 'collapse' },
  '& th, & td': {
    border: `1px solid ${theme.palette.divider}`,
    padding: '6px 12px',
    textAlign: 'left',
    verticalAlign: 'top'
  },
  '& code': { backgroundColor: theme.palette.action.hover, padding: '2px 4px' },
  '& blockquote': {
    margin: 0,
    paddingLeft: '16px',
    borderLeft: `4px solid ${theme.palette.primary.main}`
  }
})

const Contents = ({
  current
}: Readonly<{ current?: string }>): React.ReactElement => (
  <Box component='nav' aria-label='User guide'>
    <Box component='ul' sx={{ listStyle: 'none', padding: 0 }}>
      {guide.pages.map(({ name, title }) => (
        <li key={name}>
          <Link
            component={RouterLink}
            to={guidePath(name)}
            aria-current={name === current ? 'page' : undefined}
            sx={{
              display: 'block',
              paddingY: 0.75,
              fontWeight: name === current ? 'bold' : undefined
            }}>
            {title}
          </Link>
        </li>
      ))}
    </Box>
  </Box>
)

const Results = ({
  query,
  results
}: Readonly<{
  query: string
  results: GuideResult[]
}>): React.ReactElement => (
  <>
    <Typography role='status'>
      {results.length === 0
        ? `Nothing found for “${query}”. Try fewer words, or a different one.`
        : `${results.length} found for “${query}”`}
    </Typography>
    <Box component='ul' sx={{ listStyle: 'none', padding: 0 }}>
      {results.map(({ section, snippet }) => (
        <Box component='li' key={section.id} sx={{ marginY: 2 }}>
          <Link
            component={RouterLink}
            to={guidePath(section.page, section.slug)}
            sx={{ fontWeight: 'bold' }}>
            {section.slug === ''
              ? section.pageTitle
              : `${section.pageTitle}: ${section.title}`}
          </Link>
          <Typography variant='body2'>
            {snippet.map(({ text, match }, index) =>
              match ? <mark key={index}>{text}</mark> : text
            )}
          </Typography>
        </Box>
      ))}
    </Box>
  </>
)

/** docs/user-guide/, built into the app, with a search. */
export default function UserGuide(): React.ReactElement {
  const { page: name, section } = useParams()
  // in the address, so that Back returns to the results
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const searching = query.trim() !== ''
  const results = useMemo(() => (searching ? search(query) : []), [query])
  const page = guide.pages.find((p) => p.name === name) ?? guide.pages[0]

  useEffect(() => {
    if (searching) return
    const heading =
      section !== undefined ? document.getElementById(section) : null
    if (heading !== null) heading.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [page, section, searching])

  return (
    <Card sx={{ marginY: 2 }}>
      <Title title='User guide' />
      <CardContent
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          gap: 4
        }}>
        <Box
          sx={{
            width: { md: 220 },
            flexShrink: 0,
            // keep the search in view, below the app bar
            position: { md: 'sticky' },
            top: 64,
            alignSelf: { md: 'flex-start' }
          }}>
          <TextField
            type='search'
            label='Search the guide'
            size='small'
            fullWidth
            value={query}
            onChange={({ target: { value } }) => {
              setParams(value === '' ? {} : { q: value }, { replace: true })
            }}
          />
          <Contents current={searching ? undefined : page.name} />
        </Box>
        <Box sx={contentSx}>
          {searching ? (
            <Results query={query.trim()} results={results} />
          ) : (
            <GuideMarkdown
              tokens={page.tokens}
              page={page.name}
              images={images}
            />
          )}
        </Box>
      </CardContent>
    </Card>
  )
}

export const USER_GUIDE_ROUTE = `${GUIDE_PATH}/:page?/:section?`
