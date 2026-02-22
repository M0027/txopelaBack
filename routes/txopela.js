const express = require("express")

const router = express.Router()

// retorna txopelas com status 'disponivel'
router.get("/disponiveis", (req, res) => {
	const db = req.app.get("db")
	const io = req.app.get("io")

	db.all(
		"SELECT id, matricula, lat, lng FROM txopelas WHERE status = 'disponivel'",
		[],
		(err, rows) => {
			if (err) return res.status(500).json({ error: "Erro ao buscar txopelas" })

			const mapped = rows.map((r) => ({
				id: r.id,
				Matricula: r.matricula,
				latitude: r.lat=-26.123+r.id,
				longitude: r.lng=32.456
			}))

			if (io) io.emit("txopelas:disponiveis", mapped)
   console.log("Txopelas disponíveis:", mapped)
			res.json(mapped)
		}
	)
})

// atualiza status do txopela (recebe status no body ou query)
router.put("/:id/status", (req, res) => {
	const { id } = req.params
	const status = req.body && req.body.status ? req.body.status : req.query.status

	if (!status) return res.status(400).json({ error: "Parâmetro 'status' obrigatório" })

	const db = req.app.get("db")
	const io = req.app.get("io")

	db.run("UPDATE txopelas SET status = ? WHERE id = ?", [status, id], function (err) {
		if (err) return res.status(500).json({ error: "Erro ao atualizar status" })

		const result = { id: Number(id), status }

		if (io) io.emit("txopela:status_atualizado", result)
        console.log("Status do txopela atualizado:", result)
		res.json(result)
	})
})

module.exports = router

