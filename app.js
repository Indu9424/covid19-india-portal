const express = require('express')
const app = express()
const sqlite3 = require('sqlite3')
const {open} = require('sqlite')
const path = require('path')
app.use(express.json())
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')
const dbpath = path.join(__dirname, 'covid19IndiaPortal.db')
let db = null

const InitializeDbAndServer = async () => {
  try {
    db = await open({
      filename: dbpath,
      driver: sqlite3.Database,
    })
    app.listen(3000, () => {
      console.log('Server Running at http://localhost:3000/')
    })
  } catch (e) {
    console.log(`Error message:${e.message}`)
    process.exit(1)
  }
}
InitializeDbAndServer()
const COnverDbObject = dbObject => {
  return {
    stateId: dbObject.state_id,
    stateName: dbObject.state_name,
    population: dbObject.population,
  }
}

const stateDbObject = dbObject => {
  return {
    districtId: dbObject.district_id,
    districtName: dbObject.district_name,
    stateId: dbObject.state_id,
    cases: dbObject.cases,
    cured: dbObject.cured,
    active: dbObject.active,
    deaths: dbObject.deaths,
  }
}

const authenticationheader = async (request, response, next) => {
  let jwtToken
  const authHeader = request.headers['authorization']
  if (authHeader !== undefined) {
    jwtToken = authHeader.split(' ')[1]
  }
  if (jwtToken === undefined) {
    response.status(401)
    response.send('Invalid JWT Token')
  } else {
    jwt.verify(jwtToken, 'christy@123', async (error, payload) => {
      if (error) {
        response.status(401)
        response.send('Invalid JWT Token')
      } else {
        next()
      }
    })
  }
}
app.post('/login/', async (request, response) => {
  const {username, password} = request.body
  const SelectQuery = `SELECT * FROM user WHERE username='${username}';`
  const api1 = await db.get(SelectQuery)
  if (api1 === undefined) {
    response.status(400)
    response.send('Invalid user')
  } else {
    const ispasswdcheck = await bcrypt.compare(password, api1.password)
    if (ispasswdcheck === false) {
      response.status(400)
      response.send('Invalid password')
    } else {
      const payload = {username: username}
      const jwtToken = jwt.sign(payload, 'christy@123')
      response.send({jwtToken})
    }
  }
})

//api 2

app.get('/states/', authenticationheader, async (request, response) => {
  const selectState = `SELECT * FROM state order by state_id`
  const dbresult = await db.all(selectState)
  response.send(dbresult.map(each => COnverDbObject(each)))
})

//API 3

app.get(
  '/states/:stateId/',
  authenticationheader,
  async (request, response) => {
    const {stateId} = request.params
    const getstate = `SELECT * FROM state WHERE state_id=${stateId};`
    const dbresult = await db.get(getstate)

    if (dbresult === undefined) {
      response.status(404)
      response.send('State Not Found')
    } else {
      response.send(COnverDbObject(dbresult))
    }
  },
)

app.post('/districts/', authenticationheader, async (request, response) => {
  const {districtName, stateId, cases, cured, active, deaths} = request.body
  const insertQuery = `INSERT INTO district(district_name,state_id,cases,cured,active,deaths)
  VALUES('${districtName}',${stateId},${cases},${cured},${active},${deaths})`
  const dbresult = await db.run(insertQuery)
  response.send('District Successfully Added')
})

app.get(
  '/districts/:districtId/',
  authenticationheader,
  async (request, response) => {
    const {districtId} = request.params
    const getdistrict = `
  SELECT * 
  From district 
  where district_id=${districtId};`
    const districtlist = await db.get(getdistrict)
    response.send({
      districtId: districtlist.district_id,
      districtName: districtlist.district_name,
      stateId: districtlist.state_id,
      cases: districtlist.cases,
      cured: districtlist.cured,
      active: districtlist.active,
      deaths: districtlist.deaths,
    })
  },
)
//API 5
app.delete(
  '/districts/:districtId/',
  authenticationheader,
  async (request, response) => {
    const {districtId} = request.params
    const getdistrict = `
  DELETE 
  From district 
  where district_id=${districtId};`
    const deletedis = await db.run(getdistrict)
    response.send('District Removed')
  },
)

//API 6
app.put(
  '/districts/:districtId/',
  authenticationheader,
  async (request, response) => {
    const {districtId} = request.params
    const {districtName, stateId, cases, cured, active, deaths} = request.body

    const updateDistrictQuery = `
    UPDATE district
    SET 
      district_name = '${districtName}',
      state_id = ${stateId},
      cases = ${cases},
      cured = ${cured},
      active = ${active},
      deaths = ${deaths}
    WHERE district_id = ${districtId};
  `

    await db.run(updateDistrictQuery)
    response.send('District Details Updated')
  },
)

//API 7
app.get(
  '/states/:stateId/stats/',
  authenticationheader,
  async (request, response) => {
    const {stateId} = request.params
    const statsQuery = `
  SELECT SUM(cases),SUM(cured),SUM(active),SUM(deaths)
  FROM district 
  WHERE state_id=${stateId};`
    const stats = await db.get(statsQuery)
    console.log(stats)
    response.send({
      totalCases: stats['SUM(cases)'],
      totalCured: stats['SUM(cured)'],
      totalActive: stats['SUM(active)'],
      totalDeaths: stats['SUM(deaths)'],
    })
  },
)

//API 8

app.get(
  '/districts/:districtId/details/',
  authenticationheader,
  async (request, response) => {
    const {districtId} = request.params
    const getstate = `
  SELECT * 
  From district join state on district.state_id=state.state_id
  where district_id=${districtId};`
    const stateslist = await db.get(getstate)
    response.send({
      stateName: stateslist.state_name,
    })
  },
)

module.exports = app
