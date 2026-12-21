package projects

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/maruf-pfc/trestle/internal/securestore"
)

var errCredentialKeys = errors.New("cannot decrypt an existing integration credential; verify the current and previous keys")

// ProtectIntegrationCredentials encrypts legacy rows and rotates ciphertext
// from the previous key in one transaction. The application must be stopped
// during rotation: readers on a running instance could otherwise use an old key.
func ProtectIntegrationCredentials(ctx context.Context, db *pgxpool.Pool, current, previous *securestore.Key) (int, error) {
	if current == nil {
		return 0, securestore.ErrKeyRequired
	}
	count := 0
	err := pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		// Prevent concurrent integration writes (including insertion of new rows).
		if _, err := tx.Exec(ctx, "LOCK TABLE project_integrations IN SHARE ROW EXCLUSIVE MODE"); err != nil {
			return errors.New("could not lock integration credentials")
		}
		rows, err := tx.Query(ctx, "SELECT workspace_id, project_id, provider, secret FROM project_integrations ORDER BY workspace_id, project_id, provider")
		if err != nil {
			return errors.New("could not read integration credentials")
		}
		type stored struct {
			ws, project          uuid.UUID
			provider, credential string
		}
		items, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (stored, error) {
			var item stored
			err := row.Scan(&item.ws, &item.project, &item.provider, &item.credential)
			return item, err
		})
		if err != nil {
			return errors.New("could not read integration credentials")
		}
		for _, item := range items {
			aad := IntegrationCredentialAAD(item.ws, item.project, item.provider)
			plaintext := item.credential
			if securestore.IsProtected(item.credential) {
				if _, err := current.Open(item.credential, aad); err == nil {
					continue // Already encrypted with the active key; rerun is safe.
				}
				plaintext, err = previous.Open(item.credential, aad)
				if err != nil {
					return errCredentialKeys
				}
			}
			encrypted, err := current.Seal(plaintext, aad)
			if err != nil {
				return errors.New("could not encrypt integration credential")
			}
			if _, err := tx.Exec(ctx, "UPDATE project_integrations SET secret=$4 WHERE workspace_id=$1 AND project_id=$2 AND provider=$3", item.ws, item.project, item.provider, encrypted); err != nil {
				return errors.New("could not persist encrypted integration credential")
			}
			count++
		}
		return nil
	})
	if err != nil {
		if errors.Is(err, errCredentialKeys) {
			return 0, errCredentialKeys
		}
		return 0, errors.New("integration protection transaction failed; verify database connectivity, migrations and permissions")
	}
	return count, nil
}
