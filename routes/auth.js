const express = require("express")
require("dotenv").config()
const bcrypt = require("bcrypt")
const jwt = require("jsonwebtoken")
const sqlite3 = require("sqlite3").verbose()

const router = express.Router()
const db = new sqlite3.Database("./database.db")


const SECRET = process.env.JWT_SECRET

// =======================
// REGISTER TXOPELA
// =======================

router.post("/register", async (req, res) => {
  const { nome, matricula, senha } = req.body

  if (!nome || !matricula || !senha) {
    return res.status(400).json({ error: "Dados incompletos" })
  }

  const hash = await bcrypt.hash(senha, 10)

  db.run(
    "INSERT INTO txopelas (nome, matricula, senha) VALUES (?, ?, ?)",
    [nome, matricula, hash],
    function (err) {
      if (err) {
        return res.status(400).json({ error: "Matrícula já existe" })
      }

      res.json({ message: "Txopela registrado com sucesso" })
    }
  )
})


// =======================
// LOGIN TXOPELA
// =======================

router.post("/login", (req, res) => {
  const { matricula, senha } = req.body

  db.get(
    "SELECT * FROM txopelas WHERE matricula = ?",
    [matricula],
    async (err, txopela) => {

      if (!txopela) {
        return res.status(400).json({ error: "Txopela não encontrado" })
      }

      const valid = await bcrypt.compare(senha, txopela.senha)

      if (!valid) {
        return res.status(400).json({ error: "Senha incorreta" })
      }

      const token = jwt.sign(
        { id: txopela.id, nome: txopela.nome },
        SECRET,
        { expiresIn: "1d" }
      )

      res.json({
        token,
        txopela: {
          id: txopela.id,
          nome: txopela.nome,
          matricula: txopela.matricula,
          status: txopela.status
        }
      })
    }
  )
})

module.exports = router