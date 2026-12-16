function sendSuccess(res, payload = {}, status = 200) {
  return res.status(status).json({
    success: true,
    ...payload
  });
}

module.exports = { sendSuccess };
