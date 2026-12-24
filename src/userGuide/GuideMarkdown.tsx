import type React from 'react'
import { Fragment } from 'react'
import { Box, Link } from '@mui/material'
import type { Token, Tokens } from 'marked'
import { Link as RouterLink } from 'react-router-dom'
import { linkPath, plainText, slugify } from './guide'

interface Props {
  tokens: Token[]
  /** The page that the tokens are from, for links within it. */
  page: string
  /** The addresses of the pictures, by file name. */
  images: Record<string, string>
}

/**
 * Shows Markdown read by `marked`. It builds React elements, not HTML, so
 * links use the app's router. It handles what the guide uses; a test fails if
 * the guide uses anything else.
 */
export default function GuideMarkdown(
  props: Readonly<Props>
): React.ReactElement {
  return (
    <>
      {props.tokens.map((token, index) => (
        <GuideToken key={index} {...props} token={token} />
      ))}
    </>
  )
}

const GuideToken = ({
  token,
  page,
  images
}: Readonly<Omit<Props, 'tokens'> & { token: Token }>): React.ReactNode => {
  const show = (tokens: Token[] = []): React.ReactElement => (
    <GuideMarkdown tokens={tokens} page={page} images={images} />
  )
  switch (token.type) {
    case 'space':
      return null
    case 'heading': {
      const { depth, tokens } = token as Tokens.Heading
      const Heading = `h${depth}` as 'h1' | 'h2' | 'h3'
      return <Heading id={slugify(plainText(tokens))}>{show(tokens)}</Heading>
    }
    case 'paragraph':
      return <p>{show(token.tokens)}</p>
    case 'blockquote':
      return <blockquote>{show(token.tokens)}</blockquote>
    case 'list': {
      const { ordered, items } = token as Tokens.List
      const List = ordered ? 'ol' : 'ul'
      return (
        <List>
          {items.map((item, index) => (
            <li key={index}>{show(item.tokens)}</li>
          ))}
        </List>
      )
    }
    case 'table': {
      const { header, rows } = token as Tokens.Table
      return (
        <Box sx={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                {header.map((cell, index) => (
                  <th key={index}>{show(cell.tokens)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, column) => (
                    <td key={column}>{show(cell.tokens)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Box>
      )
    }
    case 'strong':
      return <strong>{show(token.tokens)}</strong>
    case 'em':
      return <em>{show(token.tokens)}</em>
    case 'codespan':
      return <code>{token.text}</code>
    case 'link':
      return (
        <Link
          component={RouterLink}
          to={linkPath((token as Tokens.Link).href, page)}>
          {show(token.tokens)}
        </Link>
      )
    case 'image': {
      const { href, text } = token as Tokens.Image
      return <img src={images[href.replace('images/', '')]} alt={text} />
    }
    case 'text':
      // a list item's text holds more tokens; other text doesn't
      return token.tokens !== undefined ? (
        show(token.tokens)
      ) : (
        <Fragment>{token.text}</Fragment>
      )
    default:
      return <Fragment>{token.raw}</Fragment>
  }
}
