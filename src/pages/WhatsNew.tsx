import type React from 'react'
import { Box, Card, CardContent, Typography } from '@mui/material'
import { Title } from 'react-admin'
import changelog from '../../CHANGELOG.md?raw'
import { type ChangelogBlock, parseChangelog } from '../utils/changelog'

const blocks = parseChangelog(changelog)

const Block = ({
  block
}: Readonly<{ block: ChangelogBlock }>): React.ReactElement => {
  switch (block.type) {
    case 'title':
      return (
        <Typography variant='h5' component='h1'>
          {block.text}
        </Typography>
      )
    case 'version':
      return (
        <Typography variant='h6' component='h2' sx={{ marginTop: 4 }}>
          {block.text}
        </Typography>
      )
    case 'group':
      return (
        <Typography
          variant='subtitle1'
          component='h3'
          sx={{ marginTop: 1, fontWeight: 'bold' }}>
          {block.text}
        </Typography>
      )
    case 'text':
      return <Typography sx={{ marginY: 1 }}>{block.text}</Typography>
    case 'list':
      return (
        <Box component='ul' sx={{ marginY: 1, paddingLeft: 3 }}>
          {block.items.map((item) => (
            <Typography component='li' key={item}>
              {item}
            </Typography>
          ))}
        </Box>
      )
  }
}

/** CHANGELOG.md, built into the app because clients have no internet access. */
export default function WhatsNew(): React.ReactElement {
  return (
    <Card sx={{ marginY: 2 }}>
      <Title title="What's new" />
      <CardContent sx={{ maxWidth: '80ch' }}>
        {blocks.map((block) => (
          <Block key={block.line} block={block} />
        ))}
      </CardContent>
    </Card>
  )
}
