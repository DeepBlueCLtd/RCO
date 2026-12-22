# Glossary

## In the vault

| Term                                           | Meaning                                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [**Batch**](../processes/receiving.md#batches) | A group of items received together.                                                                    |
| **Cave**, **code**, **handle**                 | Extra protections on an item, on top of its protective marking. Clients set their own names and values |
| **Consec**                                     | The originator's consecutive serial number for an item, such as `125/2022`                             |
| **Departed**                                   | Of a user: has left. The account is kept but can't sign in                                             |
| [**Destruction**](../processes/destruction.md) | A job to destroy some items, with a certificate.                                                       |
| [**Dispatch**](../processes/dispatch.md)       | A job to send some items to somebody outside the vault.                                                |
| **Enduring project**                           | A project for work that never ends, such as recycling                                                  |
| **Hastener**                                   | A reminder sent when a receipt note hasn't come back                                                   |
| **Holder**                                     | The user an item is on loan to                                                                         |
| [**Item**](../processes/index.md)              | One piece of media.                                                                                    |
| **Legacy**                                     | Beside a name in a list: no longer offered for new records, but still on old ones                      |
| **LEP**                                        | List of effective pages: a page in a document listing what it should contain                           |
| **Live item**                                  | One that has been neither dispatched nor destroyed                                                     |
| [**Muster**](../processes/mustering.md)        | A check that items are where the register says.                                                        |
| **Platform**                                   | What the media came from                                                                               |
| **Protective marking**                         | How sensitive an item is. An item has exactly one                                                      |
| **Receipt note**                               | The paper sent with a dispatch, signed by the recipient and returned                                   |
| **Vault**, **vault location**                  | The store as a whole, and a place in it such as a shelf                                                |

## In the code

| Term                                                  | Meaning                                                                            |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **RCO**                                               | This system. The repository and its files say RCO, and the app calls itself VAL    |
| **VAL**                                               | Vault Asset Log. In the audit trail, `VAUL` is something else: an item coming back |
| [**soul**](../architecture/server.md)                 | The server that turns the SQLite database into an API.                             |
| **Extension**                                         | A route VAL adds to soul                                                           |
| **Resource**                                          | react-admin's word for a kind of record, usually a table                           |
| [**Data provider**](../architecture/data-provider.md) | The layer between the pages and the API.                                           |
| **Lifecycle callback**                                | Code the data provider runs around a change, for numbering and audit               |
| **Rich item**                                         | `richItem`, a view of an item with its batch's details                             |
| **Reference data**                                    | The lists behind the drop-downs: media types, departments and so on                |
| **Mock mode**                                         | The app with generated data and no server. Not the same as the demo                |
