const txopelaRoutes = require("./routes/txopela")
const express = require("express")
require("dotenv").config()
const http = require("http")
const { Server } = require("socket.io")
const cors = require("cors")
const sqlite3 = require("sqlite3").verbose()

const authRoutes = require("./routes/auth")

const app = express()
const server = http.createServer(app)
const io = new Server(server, {
    cors: { origin: "*" }
})

// disponibiliza io e dbpara rotas
app.set("io", io)



app.use(cors())
app.use(express.json())
app.use("/auth", authRoutes)
app.use("/txopela", txopelaRoutes)


// =======================
// BANCO DE DADOS
// =======================

const db = new sqlite3.Database("./database.db")

db.serialize(() => {

    db.run(`
        CREATE TABLE IF NOT EXISTS txopelas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            matricula TEXT NOT NULL UNIQUE,
      senha TEXT NOT NULL,
      lat REAL,
      lng REAL,
      status TEXT DEFAULT 'disponivel',
      criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
      )
      `)

    db.run(`
    CREATE TABLE IF NOT EXISTS pedidos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      passageiro_id TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      status TEXT DEFAULT 'pendente',
      txopela_id INTEGER,
      criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (txopela_id) REFERENCES txopelas(id)
      )
  `)

})


app.set("db", db)
// =======================
// SOCKET.IO
// =======================

io.on("connection", (socket) => {

    console.log("Novo cliente conectado:", socket.id)

    socket.on("entrar:txopela", (txId) => {
        socket.join(`txopela:${txId}`)
        console.log("Txopela entrou:", txId)
    })

    socket.on("entrar:passageiro", (passageiroId) => {
        socket.join(`passageiro:${passageiroId}`)
        console.log("Passageiro entrou:", passageiroId)
    })


    // =======================
    // CRIAR PEDIDO (passageiro)
    // =======================
    socket.on("pedido:criar", (data) => {
        const { passageiroId, lat, lng } = data

        console.log("Criando pedido:", data)
        db.run(
            "INSERT INTO pedidos (passageiro_id, lat, lng) VALUES (?, ?, ?)",
            [passageiroId, lat, lng],
            function (err) {
                if (err) {
                    console.log("Erro ao criar pedido:", err)
                    return
                }

                const pedidoId = this.lastID

                io.emit("novo:pedido", {
                    id: pedidoId,
                    passageiroId,
                    lat,
                    lng,
                    status: "pendente"
                })
            }
        )
    })





    // =======================
    // ACEITAR PEDIDO
    // =======================
    socket.on("pedido:aceitar", (data) => {
        const { pedidoId, txopelaId } = data

        db.run(
            "UPDATE pedidos SET status = 'aceito', txopela_id = ? WHERE id = ?",
            [txopelaId, pedidoId],
            function (err) {
                if (err) {
                    console.log("Erro ao aceitar pedido:", err)
                    return
                }

                db.run(
                    "UPDATE txopelas SET status = 'ocupado' WHERE id = ?",
                    [txopelaId]
                )

                io.emit("pedido:aceito", {
                    pedidoId,
                    txopelaId
                })
            }
        )
        console.log("Pedido aceito:", { pedidoId, txopelaId })
    })


    // =======================
    // REJEITAR PEDIDO
    // =======================
    socket.on("pedido:rejeitar", (data) => {
        const { pedidoId } = data

        db.run(
            "UPDATE pedidos SET status = 'rejeitado' WHERE id = ?",
            [pedidoId],
            function (err) {
                if (err) {
                    console.log("Erro ao rejeitar pedido:", err)
                    return
                }

                io.emit("pedido:rejeitado", { pedidoId })
            }
        )
        console.log("Pedido rejeitado:", { pedidoId })
    })


    // =======================
    // ATUALIZAR LOCALIZAÇÃO DO TXOPELA
    // =======================
    socket.on("tx:localizacao", (data) => {
        const { txopelaId, lat, lng } = data

        db.run(
            "UPDATE txopelas SET lat = ?, lng = ? WHERE id = ?",
            [lat, lng, txopelaId],
            function (err) {
                if (err) {
                    console.log("Erro ao atualizar localização:", err)
                    return
                }

                io.emit("tx:atualizado", {
                    txopelaId,
                    lat,
                    lng
                })
            }
        )
        console.log("Localização do txopela atualizada:", { txopelaId, lat, lng })
    })


    // socket.on("disconnect", () => {
    //     console.log("Cliente desconectado:", socket.id)
    // })

})


// disponibiliza db para rotas

// rotas do txopela (usa db e io via app)

// =======================
// START SERVER
// =======================

server.listen(process.env.PORT, () => {
    console.log("Servidor rodando na porta " + process.env.PORT)
})