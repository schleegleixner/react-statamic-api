import responseLiveData from '../response/responseLiveData'

// app/api/data/route.ts
export const GET = (req: Request) => responseLiveData(req)
