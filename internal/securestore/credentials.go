// Package securestore encrypts persisted provider credentials with an operator-managed key.
package securestore

import (
	"crypto/aes"
	"crypto/cipher"
	"encoding/base64"
	"errors"
	"strings"
)

const (
	// Prefix identifies encrypted values; no supported plaintext credential starts with it.
	Prefix  = "trestle:enc:"
	version = Prefix + "v1:"
)

var (
	ErrKeyRequired = errors.New("integration encryption key is required")
	ErrDecrypt     = errors.New("stored integration credential could not be decrypted")
)

// Key wraps AES-256-GCM. Its representation deliberately never prints key material.
type Key struct {
	aead cipher.AEAD
}

func (*Key) String() string   { return "[REDACTED]" }
func (*Key) GoString() string { return "[REDACTED]" }

// Parse accepts exactly 32 cryptographically random bytes encoded as standard base64.
func Parse(value string) (*Key, error) {
	raw, err := base64.StdEncoding.Strict().DecodeString(value)
	if err != nil || len(raw) != 32 || base64.StdEncoding.EncodeToString(raw) != value {
		clear(raw)
		return nil, errors.New("must be standard base64 encoding of 32 bytes")
	}
	defer clear(raw)
	block, err := aes.NewCipher(raw)
	if err != nil {
		return nil, errors.New("could not initialize encryption key")
	}
	aead, err := cipher.NewGCMWithRandomNonce(block)
	if err != nil {
		return nil, errors.New("could not initialize credential encryption")
	}
	return &Key{aead: aead}, nil
}

func IsProtected(value string) bool {
	return strings.HasPrefix(value, Prefix)
}

// Seal encrypts a new plaintext credential. The caller owns the associated data,
// which binds the ciphertext to a specific workspace, project and provider.
func (k *Key) Seal(plaintext, associatedData string) (string, error) {
	if k == nil {
		return "", ErrKeyRequired
	}
	if plaintext == "" || IsProtected(plaintext) {
		return "", errors.New("invalid credential for encryption")
	}
	encrypted := k.aead.Seal(nil, nil, []byte(plaintext), []byte(associatedData))
	return version + base64.RawStdEncoding.EncodeToString(encrypted), nil
}

// Open supports old plaintext rows during a deliberate migration window. An
// encrypted value never falls back to plaintext on a missing key, bad
// ciphertext, unsupported version or mismatched associated data.
func (k *Key) Open(value, associatedData string) (string, error) {
	if !IsProtected(value) {
		return value, nil
	}
	if k == nil {
		return "", ErrKeyRequired
	}
	if !strings.HasPrefix(value, version) {
		return "", ErrDecrypt
	}
	encrypted, err := base64.RawStdEncoding.Strict().DecodeString(strings.TrimPrefix(value, version))
	if err != nil {
		return "", ErrDecrypt
	}
	plaintext, err := k.aead.Open(nil, nil, encrypted, []byte(associatedData))
	if err != nil {
		return "", ErrDecrypt
	}
	defer clear(plaintext)
	return string(plaintext), nil
}
