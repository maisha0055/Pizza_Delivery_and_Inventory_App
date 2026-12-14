const Pizza = require('../models/Pizza');
const Inventory = require('../models/Inventory');

// @desc Get all signature pizza varieties
// @route GET /api/pizzas
exports.getAllPizzas = async (req, res, next) => {
  try {
    const pizzas = await Pizza.find({ isAvailable: true });
    res.json({
      success: true,
      count: pizzas.length,
      pizzas
    });
  } catch (err) {
    next(err);
  }
};

// @desc Get custom builder ingredients (5 bases, 5 sauces, cheeses, veggies) with current stock status
// @route GET /api/pizzas/builder-options
exports.getBuilderOptions = async (req, res, next) => {
  try {
    const allItems = await Inventory.find();
    const items = allItems.filter(i => i.isAvailable !== false);

    const bases = items.filter(i => i.category === 'base');
    const sauces = items.filter(i => i.category === 'sauce');
    const cheeses = items.filter(i => i.category === 'cheese');
    const veggies = items.filter(i => i.category === 'veggie');

    res.json({
      success: true,
      options: {
        bases,
        sauces,
        cheeses,
        veggies
      }
    });
  } catch (err) {
    next(err);
  }
};
