
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS document_chunk_vectors;
DROP TABLE IF EXISTS document_chunks;
DROP TABLE IF EXISTS documents;
DROP TABLE IF EXISTS answers;
DROP TABLE IF EXISTS question_vectors;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS users;

--users table for authentication and user management. 
CREATE TABLE users (
  user_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  first_name VARCHAR(50) NOT NULL,
  last_name VARCHAR(50) NOT NULL,
  email VARCHAR(320) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email), --prevents two people from registering with the same email
  INDEX idx_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Questions posted by users (keyword search via FULLTEXT). stores every forum question 
CREATE TABLE questions (
  question_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  question_hash CHAR(64) NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (question_id),
  UNIQUE KEY uq_questions_hash (question_hash), --creates a unique 64 character hash of question. this privents users from submitting the exact same duplicate Q. twice.
  INDEX idx_questions_user_id (user_id),  --they allow mysql to find all questions by a specific user or sort questions from newest to oldest 
  INDEX idx_questions_created_at (created_at), 
  FULLTEXT KEY ft_questions_title_content (title, content), -- enables fast keyword searching across question titles and bodies
  CONSTRAINT fk_questions_user
    FOREIGN KEY (user_id) REFERENCES users (user_id) --links each question to the user who asked it
    ON DELETE CASCADE, -- if a user is deleted, their questions are automatically deleted too
  CONSTRAINT chk_questions_title_len CHECK (CHAR_LENGTH(title) >= 5), -- enforces rules at the database level 
  CONSTRAINT chk_questions_content_len CHECK (CHAR_LENGTH(content) >= 10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One embedding row per question (Gemini) for semantic search. finding questions with similar meaning, even if they don't use the exact same words.
CREATE TABLE question_vectors (
  vector_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  question_id INT UNSIGNED NOT NULL, -- every questions in the question table get one matching row here.
  source_text TEXT NOT NULL, -- stores the exact combined text(title and body) that was sent to gemini
  embedding_json JSON NOT NULL, -- store list of numbers returned by gemini in JASON format
  status ENUM('ready','pending','failed') NOT NULL DEFAULT 'pending', --
  model VARCHAR(128) NOT NULL DEFAULT 'gemini-embedding-001',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (vector_id),
  UNIQUE KEY uq_question_vectors_question_id (question_id),
  CONSTRAINT fk_question_vectors_question
    FOREIGN KEY (question_id) REFERENCES questions (question_id)
    ON DELETE CASCADE -- if question deleted, its vector row deleted too
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Answers linked to questions and authors. stores every answer 
CREATE TABLE answers (
  answer_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  question_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  content TEXT NOT NULL, -- Content including code sections
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (answer_id),
  INDEX idx_answers_question_id (question_id),
  INDEX idx_answers_user_id (user_id),
  INDEX idx_answers_created_at (created_at),
  CONSTRAINT fk_answers_question
    FOREIGN KEY (question_id) REFERENCES questions (question_id) -- linking to the specific question _id being answered 
    ON DELETE CASCADE,
  CONSTRAINT fk_answers_user
    FOREIGN KEY (user_id) REFERENCES users (user_id) -- linking to user_id  who wrote the answer.
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- RAG: user-owned PDF documents, text chunks, and chunk embeddings
CREATE TABLE documents (
  document_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(512) NOT NULL,
  mime_type VARCHAR(128) NOT NULL DEFAULT 'application/pdf',
  storage_path VARCHAR(1024) NOT NULL,
  byte_size BIGINT UNSIGNED NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending',
  error_message TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (document_id),
  INDEX idx_documents_user_created (user_id, created_at),
  CONSTRAINT fk_documents_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE document_chunks (
  chunk_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  document_id INT UNSIGNED NOT NULL,
  chunk_index INT UNSIGNED NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (chunk_id),
  UNIQUE KEY uq_document_chunks_doc_index (document_id, chunk_index),
  INDEX idx_document_chunks_document_id (document_id),
  CONSTRAINT fk_document_chunks_document
    FOREIGN KEY (document_id) REFERENCES documents (document_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE document_chunk_vectors (
  vector_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  chunk_id INT UNSIGNED NOT NULL,
  embedding JSON NOT NULL,
  model VARCHAR(128) NOT NULL DEFAULT 'text-embedding-004',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (vector_id),
  UNIQUE KEY uq_document_chunk_vectors_chunk_id (chunk_id),
  CONSTRAINT fk_document_chunk_vectors_chunk
    FOREIGN KEY (chunk_id) REFERENCES document_chunks (chunk_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
